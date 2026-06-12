import { STAGES, type ProjectMeta, type Stage } from "@aixppt/shared";
import {
  loadMeta,
  markDownstreamStale,
  readBrief,
  saveMeta,
  setStage,
} from "../projects/store.js";
import { markStageActive, markStageInactive } from "./active-stages.js";
import { runStorylineStage } from "./stages/storyline.js";
import { runChallengeStage } from "./stages/challenge.js";
import { runReviseStage } from "./stages/revise.js";

/** LLM 驱动的阶段（brief/materials 是表单/上传，export 是导出器） */
const LLM_STAGES = new Set<Stage>(["storyline", "challenge", "revise", "deck", "refine", "audit"]);

export function isLLMStage(stage: Stage): boolean {
  return LLM_STAGES.has(stage);
}

/**
 * 启动一个阶段（异步执行，立即返回）。
 * 进度经 run SSE 推送；完成后阶段状态变为 review / error。
 */
export async function runStage(
  projectId: string,
  stage: Stage,
  feedback?: string,
): Promise<{ ok: boolean; error?: string }> {
  const meta = loadMeta(projectId);
  if (!meta) return { ok: false, error: "项目不存在" };
  if (meta.stages[stage].status === "running")
    return { ok: false, error: "该阶段正在运行" };

  const brief = readBrief(projectId);
  if (!brief && stage !== "brief") {
    return { ok: false, error: "请先完成需求定义（brief）" };
  }

  markStageActive(projectId, stage);
  setStage(meta, stage, "running", { error: undefined });

  const onRunStart = (runId: string) => {
    const m = loadMeta(projectId);
    if (m) setStage(m, stage, "running", { lastRunId: runId });
    meta.stages[stage].lastRunId = runId;
  };

  // 异步执行，不阻塞请求
  void (async () => {
    let result: { ok: boolean; error?: string };
    try {
      switch (stage) {
        case "storyline":
          result = await runStorylineStage(meta, brief!, feedback, onRunStart);
          break;
        case "challenge":
          result = await runChallengeStage(meta, brief!, feedback, onRunStart);
          break;
        case "revise":
          result = await runReviseStage(meta, feedback, onRunStart);
          break;
        case "deck": {
          const { runDeckStage } = await import("./stages/deck.js");
          result = await runDeckStage(meta, brief!, feedback, onRunStart);
          break;
        }
        case "audit": {
          const { runAuditStage } = await import("./stages/audit.js");
          result = await runAuditStage(meta, brief!, feedback, onRunStart);
          break;
        }
        default:
          result = { ok: false, error: `阶段 ${stage} 不支持 LLM 运行` };
      }
    } catch (e) {
      result = { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
    markStageInactive(projectId, stage);
    const m = loadMeta(projectId);
    if (!m) return;
    if (result.ok) {
      setStage(m, stage, "review");
    } else {
      setStage(m, stage, "error", { error: result.error });
    }
  })();

  return { ok: true };
}

export function approveStage(projectId: string, stage: Stage): boolean {
  const meta = loadMeta(projectId);
  if (!meta) return false;
  const st = meta.stages[stage].status;
  // 手动阶段（materials/refine 等）允许从 pending 直接确认（视为跳过/已完成）
  if (st === "running") return false;
  setStage(meta, stage, "approved");
  return true;
}

export function reopenStage(projectId: string, stage: Stage): boolean {
  const meta = loadMeta(projectId);
  if (!meta) return false;
  setStage(meta, stage, "review");
  markDownstreamStale(meta, stage);
  return true;
}

/** 自动模式：storyline → … → audit 顺序执行，每阶段完成自动 approve */
const AUTO_SEQUENCE: Stage[] = ["storyline", "challenge", "revise", "deck", "audit"];

export async function autoRun(projectId: string): Promise<void> {
  const start = loadMeta(projectId);
  if (!start) return;
  markStageActive(projectId, "__auto__");
  start.autoRun = { running: true };
  saveMeta(start);

  for (const stage of AUTO_SEQUENCE) {
    const meta = loadMeta(projectId);
    if (!meta || !meta.autoRun?.running) return; // 被用户停止
    if (meta.stages[stage].status === "approved") continue;

    meta.autoRun = { running: true, currentStage: stage };
    saveMeta(meta);

    const launched = await runStage(projectId, stage);
    if (!launched.ok) {
      stopAutoRun(projectId);
      return;
    }
    // 轮询等待阶段结束（runStage 是异步后台执行）
    const ok = await waitStage(projectId, stage);
    if (!ok) {
      stopAutoRun(projectId);
      return;
    }
    const m2 = loadMeta(projectId);
    if (m2) setStage(m2, stage, "approved");
  }
  stopAutoRun(projectId);
}

function stopAutoRun(projectId: string) {
  markStageInactive(projectId, "__auto__");
  const meta = loadMeta(projectId);
  if (meta) {
    meta.autoRun = { running: false };
    saveMeta(meta);
  }
}

export { stopAutoRun };

async function waitStage(projectId: string, stage: Stage): Promise<boolean> {
  // 最长等 35 分钟
  const deadline = Date.now() + 35 * 60_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3000));
    const meta = loadMeta(projectId);
    if (!meta) return false;
    const st = meta.stages[stage].status;
    if (st === "review") return true;
    if (st === "error") return false;
  }
  return false;
}

export function stageOrder(stage: Stage): number {
  return STAGES.indexOf(stage);
}

export type { ProjectMeta };
