import { nanoid } from "nanoid";
import path from "node:path";
import { execa } from "execa";
import type { LLMProvider, RunEvent, RunInfo } from "@aixppt/shared";
import { spawnClaude } from "./claude-adapter.js";
import { spawnCodex } from "./codex-adapter.js";
import type { LLMRunRequest, LLMRunResult } from "./stream-events.js";

export interface RunHandle {
  runId: string;
  info: RunInfo;
  /** 已发生的事件（SSE 重放用） */
  events: RunEvent[];
  listeners: Set<(e: RunEvent) => void>;
  abort: AbortController;
  /** 子进程 pid（spawn 后填充，Windows 树杀用） */
  pid?: number;
  result?: LLMRunResult;
  resultPromise: Promise<LLMRunResult>;
}

/** Windows 下 execa 的 kill 只杀 shim，必须 taskkill /T 杀进程树。
 *  必须在 abort（杀树根）之前 await 完成，否则树根先死、子进程变孤儿。 */
async function killTree(pid: number | undefined) {
  if (!pid) return;
  if (process.platform === "win32") {
    await execa("taskkill", ["/PID", String(pid), "/T", "/F"], {
      reject: false,
      windowsHide: true,
    });
  } else {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // 进程已退出
      }
    }
  }
}

const runs = new Map<string, RunHandle>();

/** 每个 provider 串行（订阅制 CLI 并发互踩风险） */
const queues: Record<LLMProvider, Promise<unknown>> = {
  claude: Promise.resolve(),
  codex: Promise.resolve(),
};

const DEFAULT_IDLE_MS = 120_000;

export function getRun(runId: string): RunHandle | undefined {
  return runs.get(runId);
}

export function listRuns(): RunInfo[] {
  return [...runs.values()].map((r) => r.info);
}

export async function cancelRun(runId: string): Promise<boolean> {
  const h = runs.get(runId);
  if (!h || h.info.status !== "running") return false;
  h.info.status = "cancelled";
  await killTree(h.pid);
  h.abort.abort();
  return true;
}

export function startRun(
  req: Omit<LLMRunRequest, "onEvent" | "abortSignal">,
  meta: { projectId: string; stage: RunInfo["stage"]; runsBaseDir?: string },
): RunHandle {
  const runId = nanoid(10);
  const abort = new AbortController();
  const info: RunInfo = {
    runId,
    projectId: meta.projectId,
    stage: meta.stage,
    provider: req.provider,
    startedAt: new Date().toISOString(),
    status: "running",
  };
  const handle: RunHandle = {
    runId,
    info,
    events: [],
    listeners: new Set(),
    abort,
    resultPromise: undefined as unknown as Promise<LLMRunResult>,
  };

  const emit = (e: RunEvent) => {
    handle.events.push(e);
    for (const l of handle.listeners) l(e);
  };

  const runDir = meta.runsBaseDir
    ? path.join(meta.runsBaseDir, runId)
    : undefined;

  handle.resultPromise = (queues[req.provider] = queues[req.provider].then(
    async (): Promise<LLMRunResult> => {
      if (abort.signal.aborted) {
        const r: LLMRunResult = {
          text: "",
          sessionId: null,
          exitCode: -1,
          ok: false,
          errorMessage: "已取消",
        };
        handle.result = r;
        emit({ type: "done", ok: false });
        return r;
      }

      // idle 超时：长时间无事件则 kill
      // codex 的 JSONL 事件稀疏（长思考期间无输出），idle 阈值放宽
      const idleMs =
        req.idleTimeoutMs ??
        (req.provider === "codex" ? 300_000 : DEFAULT_IDLE_MS);
      let idleTimer: NodeJS.Timeout | undefined;
      const resetIdle = () => {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(async () => {
          emit({ type: "error", message: `空闲超时（${idleMs / 1000}s 无输出）` });
          await killTree(handle.pid);
          abort.abort();
        }, idleMs);
      };
      resetIdle();

      const fullReq: LLMRunRequest = {
        ...req,
        runDir,
        abortSignal: abort.signal,
        onEvent: (e) => {
          resetIdle();
          emit(e);
        },
      };

      try {
        const { proc, finish } =
          req.provider === "claude" ? spawnClaude(fullReq) : spawnCodex(fullReq);
        handle.pid = proc.pid;
        const result = await finish;
        handle.result = result;
        info.status = abort.signal.aborted
          ? "cancelled"
          : result.ok
            ? "done"
            : "error";
        if (!result.ok && result.errorMessage) {
          emit({ type: "error", message: result.errorMessage });
        }
        emit({ type: "done", ok: result.ok });
        return result;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        const r: LLMRunResult = {
          text: "",
          sessionId: null,
          exitCode: -1,
          ok: false,
          errorMessage: msg,
        };
        handle.result = r;
        info.status = "error";
        emit({ type: "error", message: msg });
        emit({ type: "done", ok: false });
        return r;
      } finally {
        if (idleTimer) clearTimeout(idleTimer);
      }
    },
  ) as Promise<LLMRunResult>);

  runs.set(runId, handle);
  // 防内存膨胀：保留最近 50 个 run
  if (runs.size > 50) {
    const oldest = [...runs.entries()].filter(
      ([, h]) => h.info.status !== "running",
    )[0];
    if (oldest) runs.delete(oldest[0]);
  }
  return handle;
}
