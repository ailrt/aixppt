import {
  StorylineLLMSchema,
  type ChallengeResult,
  type ProjectMeta,
  type Storyline,
} from "@aixppt/shared";
import { structuredCall } from "../../llm/json-guard.js";
import {
  readArtifact,
  runsDir,
  saveMeta,
  writeArtifact,
} from "../../projects/store.js";
import { loadConfig } from "../config.js";
import { loadTemplate, renderTemplate } from "../prompt-loader.js";
import { storylineToText } from "./challenge.js";

export async function runReviseStage(
  meta: ProjectMeta,
  feedback: string | undefined,
  onRunStart: (runId: string) => void,
): Promise<{ ok: boolean; error?: string }> {
  const storyline = readArtifact<Storyline>(meta.id, "storyline.json");
  const challenge = readArtifact<ChallengeResult>(meta.id, "challenge.json");
  if (!storyline || !challenge)
    return { ok: false, error: "缺少 storyline 或 challenge 产物" };

  const accepted = challenge.issues.filter((i) => i.accepted);
  if (accepted.length === 0)
    return { ok: false, error: "没有勾选任何采纳的评审意见" };

  const cfg = loadConfig();
  const provider = cfg.providers.revise;

  const acceptedText = accepted
    .map(
      (i, n) =>
        `${n + 1}. [${i.severity}]${i.page != null ? ` (P${i.page})` : ""} ${i.issue}\n   建议：${i.suggestion}${i.userNote ? `\n   用户备注：${i.userNote}` : ""}`,
    )
    .join("\n\n");

  let prompt = renderTemplate(loadTemplate("revise", meta.id), {
    acceptedIssues: acceptedText,
    userNotes: feedback ?? "（无）",
  });

  // 续接 storyline 会话则上下文里已有原稿；否则把原稿附上
  const resumeSessionId = meta.sessions["storyline"];
  if (!resumeSessionId) {
    prompt = `# 原始 Storyline\n\n${storylineToText(storyline)}\n\n---\n\n${prompt}`;
  }

  const result = await structuredCall({
    schema: StorylineLLMSchema,
    req: {
      provider,
      prompt,
      model: cfg.models[provider],
      timeoutMs: cfg.timeouts.defaultMs,
      resumeSessionId,
    },
    meta: { projectId: meta.id, stage: "revise", runsBaseDir: runsDir(meta.id) },
    onRunStart,
  });

  if (!result.ok || !result.data) return { ok: false, error: result.error };

  // 旧版本归档
  writeArtifact(meta.id, `storyline-v${storyline.version}.json`, storyline);
  const revised: Storyline = {
    version: storyline.version + 1,
    scqa: result.data.scqa,
    pages: result.data.pages.map((p, i) => ({ ...p, no: p.no ?? i + 1 })),
  };
  writeArtifact(meta.id, "storyline.json", revised);

  const { getRun } = await import("../../llm/runner.js");
  const lastRun = getRun(result.runIds[result.runIds.length - 1]);
  const sid = lastRun?.result?.sessionId;
  if (sid) {
    meta.sessions["storyline"] = sid;
    saveMeta(meta);
  }
  return { ok: true };
}
