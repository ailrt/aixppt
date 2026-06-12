import { z } from "zod";
import {
  SlideSchema,
  type Deck,
  type ProjectMeta,
  type Slide,
} from "@aixppt/shared";
import { structuredCall } from "../../llm/json-guard.js";
import { readArtifact, runsDir } from "../../projects/store.js";
import { loadConfig } from "../config.js";
import { loadTemplate, renderTemplate } from "../prompt-loader.js";

const SingleSlideSchema = z.object({ slide: SlideSchema });

export function deckOutline(deck: Deck): string {
  return deck.slides
    .map((s, i) => `${i + 1}. [${s.layout}] ${s.actionTitle}`)
    .join("\n");
}

/** 单页 AI 重生成：返回候选页（不直接写盘，由用户采纳后写入） */
export async function refineSlide(
  meta: ProjectMeta,
  slideId: string,
  instruction: string,
): Promise<{ ok: boolean; slide?: Slide; error?: string }> {
  const deck = readArtifact<Deck>(meta.id, "deck.json");
  if (!deck) return { ok: false, error: "deck.json 不存在" };
  const slide = deck.slides.find((s) => s.id === slideId);
  if (!slide) return { ok: false, error: `页面 ${slideId} 不存在` };

  const cfg = loadConfig();
  const provider = cfg.providers.refine;

  const prompt = renderTemplate(loadTemplate("refine", meta.id), {
    deckOutline: deckOutline(deck),
    slideJson: JSON.stringify(slide, null, 2),
    instruction,
  });

  const result = await structuredCall({
    schema: SingleSlideSchema,
    req: {
      provider,
      prompt,
      model: cfg.models[provider],
      timeoutMs: cfg.timeouts.defaultMs,
    },
    meta: {
      projectId: meta.id,
      stage: "refine-slide",
      runsBaseDir: runsDir(meta.id),
    },
  });

  if (!result.ok || !result.data) return { ok: false, error: result.error };
  // id 保险：LLM 偶尔会改 id
  const out = { ...result.data.slide, id: slideId } as Slide;
  return { ok: true, slide: out };
}
