/** 流水线阶段，顺序即执行顺序 */
export const STAGES = [
  "brief",
  "materials",
  "storyline",
  "challenge",
  "revise",
  "deck",
  "refine",
  "audit",
  "export",
] as const;
export type Stage = (typeof STAGES)[number];

export type StageStatus =
  | "pending"
  | "running"
  | "review" // 产物已生成，等待人工查看/确认
  | "approved"
  | "error"
  | "stale"; // 上游已重开，本阶段产物可能过期

export type LLMProvider = "claude" | "codex";

export interface StageState {
  status: StageStatus;
  /** 最近一次 run 的 id（可查 SSE/日志） */
  lastRunId?: string;
  /** error 时的人类可读信息 */
  error?: string;
  updatedAt: string;
}

export interface ProjectMeta {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  stages: Record<Stage, StageState>;
  /** LLM 会话续接：阶段名 → provider session id */
  sessions: Partial<Record<string, string>>;
  /** 自动模式是否正在运行 */
  autoRun?: { running: boolean; currentStage?: Stage };
}

export interface Brief {
  topic: string;
  audience: string;
  durationMinutes: number;
  /** 汇报要回答的核心问题（3 个左右） */
  keyQuestions: string[];
  pageTarget: number;
  language: "zh" | "en";
  extraNotes?: string;
}

/** Storyline：SCQA + 逐页大纲 */
export interface StorylinePage {
  no: number;
  title: string; // 结论式标题
  keyMessage: string; // 本页核心观点
  supportingFacts: string[];
  suggestedVisual: string; // 建议图表/版式描述
}

export interface Storyline {
  version: number; // v1 初稿, v2 修订…
  scqa: {
    situation: string;
    complication: string;
    question: string;
    answer: string;
  };
  pages: StorylinePage[];
}

export type IssueSeverity = "critical" | "major" | "suggestion";

export interface ChallengeIssue {
  id: string;
  severity: IssueSeverity;
  /** 涉及的页码，null 表示整体性问题 */
  page: number | null;
  issue: string;
  why: string;
  suggestion: string;
  /** 用户勾选：是否采纳进入修订 */
  accepted?: boolean;
  /** 用户补充意见 */
  userNote?: string;
}

export interface ChallengeResult {
  issues: ChallengeIssue[];
  overallComment: string;
}

export type AuditDimension = "strategy" | "data" | "executive" | "logic";

export interface AuditComment {
  slideId: string | null; // null = 整体
  checker: LLMProvider;
  dimension: AuditDimension;
  pass: boolean;
  comment: string;
  fixHint?: string;
  resolved?: boolean;
}

export interface AuditResult {
  comments: AuditComment[];
  summary: string;
}

export interface MaterialFile {
  name: string;
  size: number;
  addedAt: string;
  /** 截断后注入上下文的字符数 */
  chars: number;
}

/** SSE 归一化事件（LLM run 推流） */
export type RunEvent =
  | { type: "delta"; text: string }
  | { type: "status"; message: string }
  | { type: "tool"; name: string }
  | { type: "result"; text: string }
  | { type: "error"; message: string }
  | { type: "done"; ok: boolean };

export interface RunInfo {
  runId: string;
  projectId: string;
  stage: Stage | "refine-slide" | "probe";
  provider: LLMProvider;
  startedAt: string;
  status: "running" | "done" | "error" | "cancelled";
}
