import { z } from "zod";
import {
  DeckSchema,
  DeckSkeletonSchema,
  SlideSchema,
  type Brief,
  type Deck,
  type DeckSkeleton,
  type ProjectMeta,
  type Storyline,
} from "@aixppt/shared";
import { structuredCall } from "../../llm/json-guard.js";
import { readArtifact, runsDir, writeArtifact } from "../../projects/store.js";
import { loadConfig } from "../config.js";
import { loadTemplate, renderTemplate } from "../prompt-loader.js";
import { storylineToText } from "./challenge.js";

const SLIDES_PER_BATCH = 4;

const SlideBatchSchema = z.object({ slides: z.array(SlideSchema).min(1) });

export async function runDeckStage(
  meta: ProjectMeta,
  brief: Brief,
  feedback: string | undefined,
  onRunStart: (runId: string) => void,
): Promise<{ ok: boolean; error?: string }> {
  const storyline = readArtifact<Storyline>(meta.id, "storyline.json");
  if (!storyline) return { ok: false, error: "storyline.json 不存在" };

  const cfg = loadConfig();
  const provider = cfg.providers.deck;
  const callMeta = {
    projectId: meta.id,
    stage: "deck" as const,
    runsBaseDir: runsDir(meta.id),
  };

  /* ---- 第一段：骨架（无反馈且已有新鲜骨架时复用，省一次调用） ---- */
  if (!feedback) {
    const cached = readArtifact<DeckSkeleton>(meta.id, "deck-skeleton.json");
    const fs = await import("node:fs");
    const { artifactPath } = await import("../../projects/store.js");
    const skelPath = artifactPath(meta.id, "deck-skeleton.json");
    const storyPath = artifactPath(meta.id, "storyline.json");
    if (
      cached &&
      fs.existsSync(skelPath) &&
      fs.existsSync(storyPath) &&
      fs.statSync(skelPath).mtimeMs > fs.statSync(storyPath).mtimeMs
    ) {
      const r = await generateSlides(meta, brief, storyline, cached, onRunStart);
      return r;
    }
  }

  let skeletonPrompt = renderTemplate(loadTemplate("deck-skeleton", meta.id), {
    topic: brief.topic,
    audience: brief.audience,
    pageTarget: brief.pageTarget,
    storyline: storylineToText(storyline),
    date: new Date().toISOString().slice(0, 10),
  });
  if (feedback) skeletonPrompt += `\n\n# 用户反馈（必须落实）\n\n${feedback}`;

  const skeletonResult = await structuredCall({
    schema: DeckSkeletonSchema,
    req: {
      provider,
      prompt: skeletonPrompt,
      model: cfg.models[provider],
      timeoutMs: cfg.timeouts.defaultMs,
    },
    meta: callMeta,
    onRunStart,
  });
  if (!skeletonResult.ok || !skeletonResult.data) {
    return { ok: false, error: `骨架生成失败: ${skeletonResult.error}` };
  }
  const skeleton: DeckSkeleton = skeletonResult.data;
  writeArtifact(meta.id, "deck-skeleton.json", skeleton);

  return generateSlides(meta, brief, storyline, skeleton, onRunStart);
}

/* ---- 第二段：分批逐页 ---- */
async function generateSlides(
  meta: ProjectMeta,
  brief: Brief,
  storyline: Storyline,
  skeleton: DeckSkeleton,
  onRunStart: (runId: string) => void,
): Promise<{ ok: boolean; error?: string }> {
  const cfg = loadConfig();
  const provider = cfg.providers.deck;
  const callMeta = {
    projectId: meta.id,
    stage: "deck" as const,
    runsBaseDir: runsDir(meta.id),
  };
  const slides: Deck["slides"] = [];
  for (let i = 0; i < skeleton.pages.length; i += SLIDES_PER_BATCH) {
    const batch = skeleton.pages.slice(i, i + SLIDES_PER_BATCH);

    const relatedNos = new Set(
      batch.map((p) => p.storylinePageNo).filter((n): n is number => n != null),
    );
    const relatedPages = storyline.pages.filter((p) => relatedNos.has(p.no));

    const prompt = renderTemplate(loadTemplate("deck-slides", meta.id), {
      topic: brief.topic,
      audience: brief.audience,
      storylinePages:
        relatedPages.length > 0
          ? relatedPages
              .map(
                (p) =>
                  `### P${p.no} ${p.title}\n核心观点：${p.keyMessage}\n事实：\n${p.supportingFacts.map((f) => `- ${f}`).join("\n")}`,
              )
              .join("\n\n")
          : "（本批为封面/结构页，无对应 storyline 页）",
      skeletonPages: batch
        .map(
          (p) =>
            `- id=${p.id} layout=${p.layout} storyline页=${p.storylinePageNo ?? "无"}\n  要求：${p.brief}`,
        )
        .join("\n"),
    });

    const batchResult = await structuredCall({
      schema: SlideBatchSchema,
      req: {
        provider,
        prompt,
        model: cfg.models[provider],
        timeoutMs: cfg.timeouts.defaultMs,
      },
      meta: callMeta,
      onRunStart,
    });
    if (!batchResult.ok || !batchResult.data) {
      return {
        ok: false,
        error: `第 ${i / SLIDES_PER_BATCH + 1} 批（${batch[0]?.id}~）生成失败: ${batchResult.error}`,
      };
    }
    slides.push(...batchResult.data.slides);
  }

  const deck: Deck = {
    schemaVersion: "1.0",
    meta: { ...skeleton.meta, theme: skeleton.meta.theme ?? "mckinsey-blue" },
    slides,
  };
  const valid = DeckSchema.safeParse(deck);
  if (!valid.success) {
    return {
      ok: false,
      error: `deck 整体校验失败: ${valid.error.issues
        .slice(0, 5)
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join("; ")}`,
    };
  }
  writeArtifact(meta.id, "deck.json", valid.data);
  return { ok: true };
}
