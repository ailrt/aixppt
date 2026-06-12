import fs from "node:fs";
import path from "node:path";
import type { LLMProvider } from "@aixppt/shared";
import { REPO_ROOT } from "../paths.js";

export interface PipelineConfig {
  /** 各阶段执行者。SOP 分工：storyline/revise/deck=codex，challenge/audit=claude；
   *  当前 codex 配额用尽（2026-07-08 恢复），默认全部 claude。 */
  providers: {
    storyline: LLMProvider;
    challenge: LLMProvider;
    revise: LLMProvider;
    deck: LLMProvider;
    refine: LLMProvider;
    audit: LLMProvider[];
  };
  models: Partial<Record<LLMProvider, string>>;
  timeouts: { defaultMs: number; auditMs: number };
}

const DEFAULTS: PipelineConfig = {
  providers: {
    storyline: "claude",
    challenge: "claude",
    revise: "claude",
    deck: "claude",
    refine: "claude",
    audit: ["claude"],
  },
  models: { claude: "claude-sonnet-4-6" },
  timeouts: { defaultMs: 15 * 60_000, auditMs: 30 * 60_000 },
};

const CONFIG_PATH = path.join(REPO_ROOT, "aixppt.config.json");

export function loadConfig(): PipelineConfig {
  try {
    const user = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    return {
      ...DEFAULTS,
      ...user,
      providers: { ...DEFAULTS.providers, ...user.providers },
      models: { ...DEFAULTS.models, ...user.models },
      timeouts: { ...DEFAULTS.timeouts, ...user.timeouts },
    };
  } catch {
    return DEFAULTS;
  }
}

export function saveConfig(cfg: PipelineConfig): void {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}
