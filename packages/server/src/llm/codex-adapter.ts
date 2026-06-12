import { execa, type ResultPromise } from "execa";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { childEnv } from "./proxy.js";
import type { LLMRunRequest, LLMRunResult, RunEvent } from "./stream-events.js";

interface ParseState {
  threadId: string | null;
  lastItemText: string | null;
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
  switch (ev.type) {
    case "thread.started":
      state.threadId = ev.thread_id ?? null;
      emit({ type: "status", message: "会话已建立" });
      break;
    case "turn.started":
      emit({ type: "status", message: "生成中…" });
      break;
    case "item.completed": {
      const item = ev.item;
      if (item?.type === "agent_message" && item.text) {
        state.lastItemText = item.text;
        emit({ type: "delta", text: item.text });
      } else if (item?.type === "command_execution") {
        emit({ type: "tool", name: item.command ?? "command" });
      } else if (item?.type === "reasoning" && item.text) {
        emit({ type: "status", message: "思考中…" });
      }
      break;
    }
    case "turn.failed":
    case "error":
      emit({ type: "error", message: ev.message ?? ev.error?.message ?? "codex 错误" });
      break;
  }
}

export function spawnCodex(req: LLMRunRequest): {
  proc: ResultPromise;
  finish: Promise<LLMRunResult>;
} {
  const emit = req.onEvent ?? (() => {});
  const workDir =
    req.runDir ?? fs.mkdtempSync(path.join(os.tmpdir(), "aixppt-codex-"));
  fs.mkdirSync(workDir, { recursive: true });
  const lastMsgFile = path.join(workDir, "last-message.txt");

  const args = [
    "exec",
    "--json",
    "--color",
    "never",
    "-s",
    "read-only",
    "--skip-git-repo-check",
  ];
  if (req.resumeSessionId) {
    // resume 子命令需紧跟 exec
    args.splice(1, 0, "resume", req.resumeSessionId);
  }
  if (req.cwd) args.push("-C", req.cwd);
  if (req.model) args.push("-m", req.model);
  if (req.jsonSchema) {
    const schemaFile = path.join(workDir, "schema.json");
    fs.writeFileSync(schemaFile, JSON.stringify(req.jsonSchema));
    args.push("--output-schema", schemaFile);
  }
  args.push("-o", lastMsgFile, "-");

  // codex 无 --append-system-prompt：system prompt 拼到 prompt 顶部
  const fullPrompt = req.systemPrompt
    ? `<system>\n${req.systemPrompt}\n</system>\n\n${req.prompt}`
    : req.prompt;

  const state: ParseState = { threadId: null, lastItemText: null };

  const proc = execa("codex", args, {
    input: fullPrompt,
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
      fs.writeFileSync(path.join(workDir, "raw.jsonl"), rawLines.join("\n"));
      if (stderr) fs.writeFileSync(path.join(workDir, "stderr.txt"), stderr);
      fs.writeFileSync(
        path.join(workDir, "meta.json"),
        JSON.stringify(
          { provider: "codex", args, exitCode: r.exitCode, sessionId: state.threadId },
          null,
          2,
        ),
      );
    }

    // 结果优先级：-o 落盘文件 > JSONL 中最后一条 agent_message
    let text = "";
    if (fs.existsSync(lastMsgFile)) {
      text = fs.readFileSync(lastMsgFile, "utf8").trim();
    }
    if (!text && state.lastItemText) text = state.lastItemText;

    let structured: unknown;
    if (req.jsonSchema && text) {
      try {
        structured = JSON.parse(text);
      } catch {
        // 留给上层 json-guard 容错
      }
    }

    const ok = r.exitCode === 0 && text.length > 0;
    // 配额用尽等错误在 stderr
    const quotaHit = /usage limit/i.test(stderr);
    return {
      text,
      structured,
      sessionId: state.threadId,
      exitCode: r.exitCode ?? -1,
      ok,
      errorMessage: ok
        ? undefined
        : quotaHit
          ? "Codex 配额已用尽（详见 stderr），请切换 claude 执行"
          : stderr.slice(0, 2000) || "codex 进程异常退出",
    };
  })();

  return { proc, finish };
}
