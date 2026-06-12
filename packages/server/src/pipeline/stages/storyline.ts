import {
  StorylineLLMSchema,
  type Brief,
  type ProjectMeta,
  type Storyline,
} from "@aixppt/shared";
import { structuredCall } from "../../llm/json-guard.js";
import { packMaterials } from "../../projects/materials.js";
import { runsDir, saveMeta, writeArtifact } from "../../projects/store.js";
import { loadConfig } from "../config.js";
import { loadTemplate, renderTemplate } from "../prompt-loader.js";

export async function runStorylineStage(
  meta: ProjectMeta,
  brief: Brief,
  feedback: string | undefined,
  onRunStart: (runId: string) => void,
): Promise<{ ok: boolean; error?: string }> {
  const cfg = loadConfig();
  const provider = cfg.providers.storyline;
  const materials = packMaterials(meta.id);

  let prompt = renderTemplate(loadTemplate("storyline", meta.id), {
    topic: brief.topic,
    audience: brief.audience,
    durationMinutes: brief.durationMinutes,
    pageTarget: brief.pageTarget,
    keyQuestions: brief.keyQuestions.map((q, i) => `  ${i + 1}. ${q}`).join("\n"),
    extraNotes: brief.extraNotes ? `- 补充说明：${brief.extraNotes}` : "",
    materials: materials.text || "（无参考资料，基于行业常识构建，关键数据标注[待核实]）",
  });
  if (feedback) {
    prompt += `\n\n# 用户对上一版的反馈（必须落实）\n\n${feedback}`;
  }

  const result = await structuredCall({
    schema: StorylineLLMSchema,
    req: {
      provider,
      prompt,
      model: cfg.models[provider],
      timeoutMs: cfg.timeouts.defaultMs,
      // 重做时续上次会话，保留上下文
      resumeSessionId: feedback ? meta.sessions["storyline"] : undefined,
    },
    meta: { projectId: meta.id, stage: "storyline", runsBaseDir: runsDir(meta.id) },
    onRunStart,
  });

  if (!result.ok || !result.data) {
    return { ok: false, error: result.error };
  }

  const storyline: Storyline = {
    version: 1,
    scqa: result.data.scqa,
    pages: result.data.pages.map((p, i) => ({ ...p, no: p.no ?? i + 1 })),
  };
  writeArtifact(meta.id, "storyline.json", storyline);

  // 记录会话供 revise 续接（structuredCall 内部可能换了 session，取 runner 里最后一次）
  const { getRun } = await import("../../llm/runner.js");
  const lastRun = getRun(result.runIds[result.runIds.length - 1]);
  const sid = lastRun?.result?.sessionId;
  if (sid) {
    meta.sessions["storyline"] = sid;
    saveMeta(meta);
  }
  return { ok: true };
}
