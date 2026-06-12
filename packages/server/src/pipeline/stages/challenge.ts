import { nanoid } from "nanoid";
import {
  ChallengeLLMSchema,
  type Brief,
  type ChallengeResult,
  type ProjectMeta,
  type Storyline,
} from "@aixppt/shared";
import { structuredCall } from "../../llm/json-guard.js";
import { readArtifact, runsDir, writeArtifact } from "../../projects/store.js";
import { loadConfig } from "../config.js";
import { loadTemplate, renderTemplate } from "../prompt-loader.js";

export function storylineToText(s: Storyline): string {
  const scqa = `## SCQA\n- Situation: ${s.scqa.situation}\n- Complication: ${s.scqa.complication}\n- Question: ${s.scqa.question}\n- Answer: ${s.scqa.answer}`;
  const pages = s.pages
    .map(
      (p) =>
        `### P${p.no} ${p.title}\n核心观点：${p.keyMessage}\n支撑事实：\n${p.supportingFacts.map((f) => `  - ${f}`).join("\n")}\n建议图表：${p.suggestedVisual}`,
    )
    .join("\n\n");
  return `${scqa}\n\n${pages}`;
}

export async function runChallengeStage(
  meta: ProjectMeta,
  brief: Brief,
  feedback: string | undefined,
  onRunStart: (runId: string) => void,
): Promise<{ ok: boolean; error?: string }> {
  const storyline = readArtifact<Storyline>(meta.id, "storyline.json");
  if (!storyline) return { ok: false, error: "storyline.json 不存在，请先完成上一阶段" };

  const cfg = loadConfig();
  const provider = cfg.providers.challenge;

  let prompt = renderTemplate(loadTemplate("challenge", meta.id), {
    topic: brief.topic,
    audience: brief.audience,
    keyQuestions: brief.keyQuestions.map((q, i) => `  ${i + 1}. ${q}`).join("\n"),
    storyline: storylineToText(storyline),
  });
  if (feedback) prompt += `\n\n# 用户补充的评审关注点\n\n${feedback}`;

  const result = await structuredCall({
    schema: ChallengeLLMSchema,
    req: {
      provider,
      prompt,
      model: cfg.models[provider],
      timeoutMs: cfg.timeouts.defaultMs,
    },
    meta: { projectId: meta.id, stage: "challenge", runsBaseDir: runsDir(meta.id) },
    onRunStart,
  });

  if (!result.ok || !result.data) return { ok: false, error: result.error };

  const challenge: ChallengeResult = {
    overallComment: result.data.overallComment,
    issues: result.data.issues.map((i) => ({
      ...i,
      id: nanoid(6),
      // 默认勾选 critical/major，suggestion 留给用户决定
      accepted: i.severity !== "suggestion",
    })),
  };
  writeArtifact(meta.id, "challenge.json", challenge);
  return { ok: true };
}
