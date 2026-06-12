import { z } from "zod";

export const DECK_SCHEMA_VERSION = "1.0";

/* ---------- 图表规格 ---------- */

export const ChartTypeSchema = z.enum([
  "column",
  "bar",
  "line",
  "pie",
  "doughnut",
  "area",
  "waterfall",
  "stacked-column",
]);
export type ChartType = z.infer<typeof ChartTypeSchema>;

export const ChartSpecSchema = z.object({
  chartType: ChartTypeSchema,
  categories: z.array(z.string()).min(1),
  series: z
    .array(
      z.object({
        name: z.string(),
        values: z.array(z.number()),
      }),
    )
    .min(1),
  unit: z.string().optional().describe("数值单位，如 亿美元 / EB / %"),
  valueFormat: z.enum(["0", "0.0", "0%"]).optional(),
  /** 麦肯锡式单点强调：高亮某一根柱/某个点 */
  highlight: z
    .object({ seriesIndex: z.number(), categoryIndex: z.number() })
    .optional(),
  source: z.string().optional(),
});
export type ChartSpec = z.infer<typeof ChartSpecSchema>;

/* ---------- 公共字段 ---------- */

const slideBase = {
  id: z.string().describe("唯一 id，如 s01"),
  kicker: z.string().optional().describe("页眉小标签，如章节名"),
  actionTitle: z
    .string()
    .describe("结论式标题：完整句子陈述本页结论，而非主题词"),
  footnote: z.string().optional(),
  source: z.string().optional().describe("数据来源行"),
  pageIntent: z
    .string()
    .optional()
    .describe("本页要回答的问题，用于审核对照"),
};

/* ---------- 13 种 layout ---------- */

export const CoverSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("cover"),
  subtitle: z.string().optional(),
  client: z.string().optional(),
  date: z.string().optional(),
  presenter: z.string().optional(),
});

export const ExecutiveSummarySlideSchema = z.object({
  ...slideBase,
  layout: z.literal("executive-summary"),
  points: z
    .array(
      z.object({
        label: z.string().describe("编号或短标签，如 1 / 机会"),
        text: z.string(),
        refSection: z.string().optional().describe("指向的章节"),
      }),
    )
    .min(2)
    .max(6),
});

export const AgendaSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("agenda"),
  items: z.array(z.string()).min(2).max(8),
  activeIndex: z.number().optional().describe("当前高亮章节（用于复用做章节页）"),
});

export const SectionDividerSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("section-divider"),
  sectionNumber: z.string().describe("如 01 / 02"),
  sectionTitle: z.string(),
});

export const EvidenceBlockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("fact"),
    title: z.string().optional(),
    text: z.string(),
  }),
  z.object({
    type: z.literal("big-number"),
    value: z.string().describe("如 5.2x / $48B"),
    label: z.string(),
  }),
  z.object({
    type: z.literal("mini-chart"),
    chart: ChartSpecSchema,
  }),
  z.object({
    type: z.literal("quote"),
    text: z.string(),
    attribution: z.string().optional(),
  }),
]);
export type EvidenceBlock = z.infer<typeof EvidenceBlockSchema>;

export const InsightEvidenceSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("insight-evidence"),
  insights: z
    .array(z.object({ title: z.string(), text: z.string() }))
    .min(1)
    .max(4)
    .describe("左侧观点要点"),
  evidence: z.array(EvidenceBlockSchema).min(1).max(3).describe("右侧证据块"),
  implication: z.string().optional().describe("底部 So-what 一句话"),
});

export const TwoColumnCompareSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("two-column-compare"),
  leftTitle: z.string(),
  rightTitle: z.string(),
  rows: z
    .array(
      z.object({
        dimension: z.string().optional(),
        left: z.string(),
        right: z.string(),
      }),
    )
    .min(2)
    .max(7),
  verdict: z.string().optional().describe("底部结论"),
});

export const Matrix2x2SlideSchema = z.object({
  ...slideBase,
  layout: z.literal("matrix-2x2"),
  xAxis: z.object({ label: z.string(), low: z.string(), high: z.string() }),
  yAxis: z.object({ label: z.string(), low: z.string(), high: z.string() }),
  quadrantLabels: z
    .object({
      topLeft: z.string(),
      topRight: z.string(),
      bottomLeft: z.string(),
      bottomRight: z.string(),
    })
    .optional(),
  items: z
    .array(
      z.object({
        label: z.string(),
        x: z.number().min(0).max(1).describe("0~1 横轴位置"),
        y: z.number().min(0).max(1).describe("0~1 纵轴位置"),
        emphasis: z.boolean().optional(),
      }),
    )
    .min(2)
    .max(12),
  takeaway: z.string().optional(),
});

export const TimelineSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("timeline"),
  phases: z
    .array(
      z.object({
        period: z.string().describe("如 2026 H1 / 第一阶段"),
        title: z.string(),
        milestones: z.array(z.string()).max(4),
        emphasis: z.boolean().optional(),
      }),
    )
    .min(2)
    .max(6),
});

export const ChartSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("chart"),
  chart: ChartSpecSchema,
  takeaways: z.array(z.string()).min(1).max(3).describe("右侧/底部要点"),
});

export const TableSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("table"),
  columns: z.array(z.string()).min(2).max(6),
  rows: z.array(z.array(z.string())).min(2).max(10),
  highlightRow: z.number().optional(),
  takeaway: z.string().optional(),
});

export const QuoteSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("quote"),
  quote: z.string(),
  attribution: z.string(),
  context: z.string().optional(),
});

export const RecommendationsSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("recommendations"),
  recommendations: z
    .array(
      z.object({
        what: z.string(),
        who: z.string(),
        when: z.string(),
        priority: z.enum(["P0", "P1", "P2"]).optional(),
      }),
    )
    .min(2)
    .max(6),
});

export const KpiBannerSlideSchema = z.object({
  ...slideBase,
  layout: z.literal("kpi-banner"),
  kpis: z
    .array(
      z.object({
        value: z.string(),
        label: z.string(),
        trend: z.enum(["up", "down", "flat"]).optional(),
      }),
    )
    .min(3)
    .max(5),
  narrative: z.string().optional(),
});

/* ---------- Deck ---------- */

export const SlideSchema = z.discriminatedUnion("layout", [
  CoverSlideSchema,
  ExecutiveSummarySlideSchema,
  AgendaSlideSchema,
  SectionDividerSlideSchema,
  InsightEvidenceSlideSchema,
  TwoColumnCompareSlideSchema,
  Matrix2x2SlideSchema,
  TimelineSlideSchema,
  ChartSlideSchema,
  TableSlideSchema,
  QuoteSlideSchema,
  RecommendationsSlideSchema,
  KpiBannerSlideSchema,
]);
export type Slide = z.infer<typeof SlideSchema>;
export type SlideLayout = Slide["layout"];

export const LAYOUTS: SlideLayout[] = [
  "cover",
  "executive-summary",
  "agenda",
  "section-divider",
  "insight-evidence",
  "two-column-compare",
  "matrix-2x2",
  "timeline",
  "chart",
  "table",
  "quote",
  "recommendations",
  "kpi-banner",
];

export const DeckMetaSchema = z.object({
  title: z.string(),
  subtitle: z.string().optional(),
  client: z.string().optional(),
  date: z.string(),
  author: z.string().optional(),
  theme: z.string().default("mckinsey-blue"),
});

export const DeckSchema = z.object({
  schemaVersion: z.literal(DECK_SCHEMA_VERSION).default(DECK_SCHEMA_VERSION),
  meta: DeckMetaSchema,
  slides: z.array(SlideSchema).min(1),
});
export type Deck = z.infer<typeof DeckSchema>;

/** deck 骨架（两段式生成的第一段产物） */
export const DeckSkeletonSchema = z.object({
  meta: DeckMetaSchema,
  pages: z.array(
    z.object({
      id: z.string(),
      layout: z.enum(LAYOUTS as [SlideLayout, ...SlideLayout[]]),
      storylinePageNo: z.number().nullable(),
      brief: z.string().describe("本页要表达什么（给逐页生成用）"),
    }),
  ),
});
export type DeckSkeleton = z.infer<typeof DeckSkeletonSchema>;
