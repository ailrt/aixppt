import { execa, type ResultPromise } from "execa";
import fs from "node:fs";
import path from "node:path";
import { childEnv } from "./proxy.js";
import type { LLMRunRequest, LLMRunResult, RunEvent } from "./stream-events.js";

const DEFAULT_MODEL = "claude-sonnet-4-6";

/** 解析 stream-json 行 → 归一化事件；返回提取到的 session/result 信息 */
interface ParseState {
  sessionId: string | null;
  finalText: string | null;
  structured: unknown;
  isError: boolean;
  errorMessage?: string;
  /** 思考/无文本增量的心跳计数（防止 idle 误杀长思考） */
  heartbeat: number;
}

function parseLine(
  line: string,
  state: ParseState,
  emit: (e: RunEvent) => void,
) {
  let ev: any;
  try {
    ev = JSON.parse(line);
  } catch {
    return;
  }
  if (ev.session_id) state.sessionId = ev.session_id;

  switch (ev.type) {
    case "system":
      if (ev.subtype === "init") emit({ type: "status", message: "会话已建立" });
      break;
    case "stream_event": {
      const t = ev.event?.type;
      if (t === "content_block_delta" && ev.event.delta?.text) {
        emit({ type: "delta", text: ev.event.delta.text });
      } else {
        // thinking_delta / signature_delta 等无文本事件：
        // 必须作为心跳上报，否则模型长思考时会被 idle 超时误杀
        state.heartbeat++;
        if (state.heartbeat % 10 === 1) {
          emit({ type: "status", message: "思考中…" });
        }
      }
      break;
    }
    case "assistant": {
      // 工具调用提示（纯生成任务已禁工具，保险起见仍处理）
      const blocks = ev.message?.content ?? [];
      for (const b of blocks) {
        if (b.type === "tool_use") emit({ type: "tool", name: b.name });
      }
      break;
    }
    case "result":
      state.finalText = ev.result ?? null;
      state.structured = ev.structured_output;
      state.isError = Boolean(ev.is_error);
      if (state.isError) state.errorMessage = ev.result ?? "claude 返回错误";
      break;
  }
}

export function buildClaudeArgs(req: LLMRunRequest): string[] {
  const args = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--include-partial-messages",
    "--model",
    req.model ?? DEFAULT_MODEL,
    "--setting-sources",
    "",
  ];
  if (req.allowedTools?.length) {
    // 视觉评审等场景：只放开指定工具（如 Read 读导出页 PNG）
    args.push("--allowedTools", req.allowedTools.join(","));
    args.push("--disallowedTools", "Bash,Edit,Write,WebSearch,WebFetch,Task");
  } else {
    args.push("--disallowedTools", "Bash,Edit,Write,WebSearch,WebFetch,Task,Read,Glob,Grep");
  }
  if (req.systemPrompt) args.push("--append-system-prompt", req.systemPrompt);
  if (req.resumeSessionId) args.push("--resume", req.resumeSessionId);
  if (req.jsonSchema) {
    const schemaStr = JSON.stringify(req.jsonSchema);
    // Windows cmd.exe 命令行上限 8191 字符：大 schema 不走命令行，
    // 仅靠 json-guard 的 prompt 注入 + 容错解析 + 重试兜底（见 decisions.md §7）
    if (schemaStr.length < 6000) {
      args.push("--json-schema", schemaStr);
    }
  }
  return args;
}

export function spawnClaude(req: LLMRunRequest): {
  proc: ResultPromise;
  finish: Promise<LLMRunResult>;
} {
  const args = buildClaudeArgs(req);
  const emit = req.onEvent ?? (() => {});
  const state: ParseState = {
    sessionId: null,
    finalText: null,
    structured: undefined,
    isError: false,
    heartbeat: 0,
  };

  const proc = execa("claude", args, {
    input: req.prompt,
    cwd: req.cwd,
    env: childEnv(),
    extendEnv: false,
    windowsHide: true,
    encoding: "utf8",
    reject: false,
    timeout: req.timeoutMs ?? 15 * 60_000,
    cancelSignal: req.abortSignal,
    gracefulCancel: false,
    forceKillAfterDelay: 3000,
    buffer: false,
  });

  const finish = (async (): Promise<LLMRunResult> => {
    let buf = "";
    const rawLines: string[] = [];
    proc.stdout!.setEncoding("utf8");
    proc.stdout!.on("data", (chunk: string) => {
      buf += chunk;
      let nl: number;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        rawLines.push(line);
        parseLine(line, state, emit);
      }
    });
    let stderr = "";
    proc.stderr!.setEncoding("utf8");
    proc.stderr!.on("data", (c: string) => (stderr += c));

    const r = await proc;
    if (buf.trim()) {
      rawLines.push(buf.trim());
      parseLine(buf.trim(), state, emit);
    }

    if (req.runDir) {
      fs.mkdirSync(req.runDir, { recursive: true });
      fs.writeFileSync(path.join(req.runDir, "raw.jsonl"), rawLines.join("\n"));
      if (stderr) fs.writeFileSync(path.join(req.runDir, "stderr.txt"), stderr);
      fs.writeFileSync(
        path.join(req.runDir, "meta.json"),
        JSON.stringify(
          { provider: "claude", args, exitCode: r.exitCode, sessionId: state.sessionId },
          null,
          2,
        ),
      );
    }

    const ok = r.exitCode === 0 && !state.isError && state.finalText != null;
    return {
      text: state.finalText ?? "",
      structured: state.structured,
      sessionId: state.sessionId,
      exitCode: r.exitCode ?? -1,
      ok,
      // claude 的运行期错误（网络/鉴权/限额）常写在 result 文本而非 stderr，一并 surface
      errorMessage: ok
        ? undefined
        : (state.errorMessage ||
          state.finalText ||
          stderr.slice(0, 2000) ||
          "claude 进程异常退出"),
    };
  })();

  return { proc, finish };
}
