import { jsonrepair } from "jsonrepair";
import type { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { startRun } from "./runner.js";
import type { LLMRunRequest, LLMRunResult } from "./stream-events.js";
import type { RunInfo } from "@aixppt/shared";

/** 剥 markdown 围栏 → parse → jsonrepair 容错 */
export function tolerantParse(raw: string): unknown {
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) s = fence[1].trim();
  // 截取首个 { 或 [ 到末尾配对（应对前后缀闲话）
  const start = s.search(/[{[]/);
  if (start > 0) s = s.slice(start);
  try {
    return JSON.parse(s);
  } catch {
    return JSON.parse(jsonrepair(s));
  }
}

export interface StructuredCallOpts<T extends z.ZodTypeAny> {
  schema: T;
  req: Omit<LLMRunRequest, "onEvent" | "abortSignal" | "jsonSchema">;
  meta: { projectId: string; stage: RunInfo["stage"]; runsBaseDir?: string };
  /** 校验失败后带错误 re-prompt 的最大次数 */
  maxRetries?: number;
  onRunStart?: (runId: string) => void;
}

export interface StructuredCallResult<T> {
  ok: boolean;
  data?: T;
  rawText?: string;
  error?: string;
  runIds: string[];
}

/**
 * 结构化调用：CLI 原生 schema 约束 + 容错解析 + zod 校验 + 失败带错误重试。
 * 四层防线见 docs/decisions.md。
 */
export async function structuredCall<T extends z.ZodTypeAny>(
  opts: StructuredCallOpts<T>,
): Promise<StructuredCallResult<z.infer<T>>> {
  const jsonSchema = zodToJsonSchema(opts.schema, { target: "openAi" });
  const maxRetries = opts.maxRetries ?? 2;
  const runIds: string[] = [];

  // 防线第 2 层：schema 文本注入 prompt（CLI 的 --json-schema 并非 100% 强制，
  // 模型偶尔绕过 StructuredOutput 工具直接作答，见 docs/decisions.md）
  let prompt =
    opts.req.prompt +
    `\n\n# 输出格式（必须严格遵守的 JSON Schema）\n\n\`\`\`json\n${JSON.stringify(jsonSchema)}\n\`\`\`\n\n只输出符合该 schema 的 JSON 本身，不要 markdown 围栏、不要解释。`;
  let resumeSessionId = opts.req.resumeSessionId;
  let lastRaw = "";
  let lastError = "";
  /** 进程级瞬时失败（代理断流/非零退出）的独立重试预算 */
  let processRetries = 1;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const handle = startRun(
      { ...opts.req, prompt, resumeSessionId, jsonSchema },
      opts.meta,
    );
    runIds.push(handle.runId);
    opts.onRunStart?.(handle.runId);
    const result: LLMRunResult = await handle.resultPromise;

    if (!result.ok) {
      if (processRetries > 0) {
        processRetries--;
        attempt--; // 不占 schema 重试预算
        continue;
      }
      return {
        ok: false,
        error: result.errorMessage ?? "LLM 调用失败",
        rawText: result.text,
        runIds,
      };
    }
    lastRaw = result.text;

    // 取候选：原生 structured 优先，否则容错解析文本
    let candidate: unknown = result.structured;
    if (candidate === undefined) {
      try {
        candidate = tolerantParse(result.text);
      } catch (e) {
        lastError = `JSON 解析失败: ${e instanceof Error ? e.message : e}`;
        candidate = undefined;
      }
    }

    if (candidate !== undefined) {
      const parsed = opts.schema.safeParse(candidate);
      if (parsed.success) {
        return { ok: true, data: parsed.data, rawText: result.text, runIds };
      }
      lastError = parsed.error.issues
        .slice(0, 10)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
    }

    // 带错误 re-prompt（续会话成本低）
    if (attempt < maxRetries) {
      resumeSessionId = result.sessionId ?? resumeSessionId;
      prompt = `你上一次的输出未通过 JSON Schema 校验，错误如下：\n${lastError}\n\n请重新输出完整、合法的 JSON（只输出 JSON 本身，不要任何解释或 markdown 围栏）。`;
    }
  }

  return {
    ok: false,
    error: `结构化输出校验失败（已重试 ${maxRetries} 次）: ${lastError}`,
    rawText: lastRaw,
    runIds,
  };
}
