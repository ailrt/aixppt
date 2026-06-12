import { z } from "zod";

/** Storyline 结构化输出 schema（LLM 产物校验用） */
export const StorylinePageSchema = z.object({
  /** 可缺省：解析后由系统按顺序补号 */
  no: z.number().optional(),
  title: z.string().describe("结论式标题，完整句子"),
  keyMessage: z.string().describe("本页核心观点，一句话"),
  supportingFacts: z.array(z.string()).min(1).max(6),
  suggestedVisual: z.string().describe("建议的图表或版式"),
});

export const StorylineLLMSchema = z.object({
  scqa: z.object({
    situation: z.string(),
    complication: z.string(),
    question: z.string(),
    answer: z.string(),
  }),
  pages: z.array(StorylinePageSchema).min(3),
});
export type StorylineLLM = z.infer<typeof StorylineLLMSchema>;

/** Challenge 评审结构化输出 schema */
export const ChallengeIssueLLMSchema = z.object({
  severity: z.enum(["critical", "major", "suggestion"]),
  page: z.number().nullable().describe("涉及页码，整体性问题为 null"),
  issue: z.string().describe("问题描述"),
  why: z.string().describe("为什么这是问题（CEO 视角）"),
  suggestion: z.string().describe("具体修改建议"),
});

export const ChallengeLLMSchema = z.object({
  issues: z.array(ChallengeIssueLLMSchema).min(1),
  overallComment: z.string().describe("总体评价"),
});
export type ChallengeLLM = z.infer<typeof ChallengeLLMSchema>;

/** Audit 交叉审核结构化输出 schema */
export const AuditCommentLLMSchema = z.object({
  slideId: z.string().nullable(),
  dimension: z.enum(["strategy", "data", "executive", "logic"]),
  pass: z.boolean(),
  comment: z.string(),
  fixHint: z.string().optional(),
});

export const AuditLLMSchema = z.object({
  comments: z.array(AuditCommentLLMSchema),
  summary: z.string(),
});
export type AuditLLM = z.infer<typeof AuditLLMSchema>;
