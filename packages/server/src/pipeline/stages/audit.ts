import {
  AuditLLMSchema,
  type AuditResult,
  type Brief,
  type Deck,
  type LLMProvider,
  type ProjectMeta,
} from "@aixppt/shared";
import { structuredCall } from "../../llm/json-guard.js";
import { readArtifact, runsDir, writeArtifact } from "../../projects/store.js";
import { loadConfig } from "../config.js";
import { loadTemplate, renderTemplate } from "../prompt-loader.js";

const PERSONAS: Record<LLMProvider, string> = {
  claude: "麦肯锡的质量审核合伙人（QA Partner），以战略深度和 CEO 视角著称",
  codex: "资深行业分析师，以逻辑严密和表达精准著称",
};

export async function runAuditStage(
  meta: ProjectMeta,
  brief: Brief,
  feedback: string | undefined,
  onRunStart: (runId: string) => void,
): Promise<{ ok: boolean; error?: string }> {
  const deck = readArtifact<Deck>(meta.id, "deck.json");
  if (!deck) return { ok: false, error: "deck.json 不存在" };

  const cfg = loadConfig();
  const checkers = cfg.providers.audit;

  const mkPrompt = (provider: LLMProvider) => {
    let p = renderTemplate(loadTemplate("audit", meta.id), {
      persona: PERSONAS[provider],
      topic: brief.topic,
      audience: brief.audience,
      keyQuestions: brief.keyQuestions.map((q, i) => `  ${i + 1}. ${q}`).join("\n"),
      deckJson: JSON.stringify(deck, null, 1),
    });
    if (feedback) p += `\n\n# 用户特别关注\n\n${feedback}`;
    return p;
  };

  // 双检查者并行（不同 provider 的队列互不阻塞）
  const results = await Promise.all(
    checkers.map((provider) =>
      structuredCall({
        schema: AuditLLMSchema,
        req: {
          provider,
          prompt: mkPrompt(provider),
          model: cfg.models[provider],
          timeoutMs: cfg.timeouts.auditMs,
        },
        meta: { projectId: meta.id, stage: "audit", runsBaseDir: runsDir(meta.id) },
        onRunStart,
      }).then((r) => ({ provider, r })),
    ),
  );

  const failed = results.filter(({ r }) => !r.ok);
  if (failed.length === results.length) {
    return { ok: false, error: failed.map((f) => f.r.error).join("; ") };
  }

  const audit: AuditResult = {
    comments: results.flatMap(({ provider, r }) =>
      (r.data?.comments ?? []).map((c) => ({ ...c, checker: provider })),
    ),
    summary: results
      .filter(({ r }) => r.ok)
      .map(({ provider, r }) => `【${provider}】${r.data?.summary ?? ""}`)
      .join("\n\n"),
  };
  writeArtifact(meta.id, "audit.json", audit);
  return { ok: true };
}
