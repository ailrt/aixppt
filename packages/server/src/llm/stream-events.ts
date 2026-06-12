import type { RunEvent } from "@aixppt/shared";

export type { RunEvent };

export interface LLMRunRequest {
  provider: "claude" | "codex";
  prompt: string;
  systemPrompt?: string;
  model?: string;
  resumeSessionId?: string;
  /** JSON Schema 约束输出（claude --json-schema / codex --output-schema） */
  jsonSchema?: object;
  /** 仅 claude：放开指定工具（如 ["Read"] 用于视觉评审读 PNG）。缺省禁全部工具 */
  allowedTools?: string[];
  /** 子进程工作目录（codex agent 自读资料时指向项目目录） */
  cwd?: string;
  timeoutMs?: number;
  idleTimeoutMs?: number;
  onEvent?: (e: RunEvent) => void;
  /** 审计落盘目录；缺省不落盘 */
  runDir?: string;
  abortSignal?: AbortSignal;
}

export interface LLMRunResult {
  /** 最终 assistant 文本 */
  text: string;
  /** --json-schema / --output-schema 的结构化产物（已 parse） */
  structured?: unknown;
  sessionId: string | null;
  exitCode: number;
  ok: boolean;
  errorMessage?: string;
}
