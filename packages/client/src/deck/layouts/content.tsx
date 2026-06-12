import type { z } from "zod";
import {
  mckinseyTheme as T,
  titledPage,
  insightEvidence as ieGeo,
  twoColumnCompare as tcGeo,
  matrix2x2 as mxGeo,
  chartPage as chGeo,
  tablePage as tbGeo,
  rectToCss,
  type ExecutiveSummarySlideSchema,
  type InsightEvidenceSlideSchema,
  type TwoColumnCompareSlideSchema,
  type Matrix2x2SlideSchema,
  type TimelineSlideSchema,
  type ChartSlideSchema,
  type TableSlideSchema,
  type RecommendationsSlideSchema,
  type EvidenceBlock,
} from "@aixppt/shared";
import { pt } from "../SlideCanvas";
import { PreviewChart } from "../charts/PreviewChart";

type ExecSummary = z.infer<typeof ExecutiveSummarySlideSchema>;
type InsightEvidence = z.infer<typeof InsightEvidenceSlideSchema>;
type TwoColumn = z.infer<typeof TwoColumnCompareSlideSchema>;
type Matrix = z.infer<typeof Matrix2x2SlideSchema>;
type Timeline = z.infer<typeof TimelineSlideSchema>;
type ChartSlide = z.infer<typeof ChartSlideSchema>;
type TableSlide = z.infer<typeof TableSlideSchema>;
type Recommendations = z.infer<typeof RecommendationsSlideSchema>;

const body = rectToCss(titledPage.body);

export function ExecutiveSummaryLayout({ slide }: { slide: ExecSummary }) {
  return (
    <div style={body}>
      <div className="flex h-full flex-col justify-center gap-3">
        {slide.points.map((p, i) => (
          <div key={i} className="flex items-start gap-4">
            <span
              className="font-heading flex shrink-0 items-center justify-center rounded-full"
              style={{
                width: pt(26),
                height: pt(26),
                background: T.colors.accent,
                color: "#fff",
                fontSize: pt(T.typeScale.blockTitle),
                fontWeight: 700,
              }}
            >
              {p.label}
            </span>
            <div className="flex-1">
              <p style={{ fontSize: pt(T.typeScale.body + 1), lineHeight: 1.5 }}>
                {p.text}
              </p>
              {p.refSection && (
                <span
                  style={{
                    fontSize: pt(T.typeScale.caption),
                    color: T.colors.accent,
                  }}
                >
                  → {p.refSection}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EvidenceBlockView({ block }: { block: EvidenceBlock }) {
  switch (block.type) {
    case "big-number":
      return (
        <div className="rounded p-3" style={{ background: T.colors.bgSubtle }}>
          <div
            className="font-heading"
            style={{
              fontSize: pt(T.typeScale.kpi - 12),
              fontWeight: 700,
              color: T.colors.accent,
              lineHeight: 1.1,
            }}
          >
            {block.value}
          </div>
          <div
            style={{ fontSize: pt(T.typeScale.caption + 1), color: T.colors.inkSecondary }}
          >
            {block.label}
          </div>
        </div>
      );
    case "fact":
      return (
        <div
          className="rounded p-3"
          style={{ background: T.colors.bgSubtle, fontSize: pt(T.typeScale.body) }}
        >
          {block.title && (
            <div style={{ fontWeight: 700, color: T.colors.primary, marginBottom: 2 }}>
              {block.title}
            </div>
          )}
          {block.text}
        </div>
      );
    case "quote":
      return (
        <div
          className="rounded p-3"
          style={{
            borderLeft: `3px solid ${T.colors.accent}`,
            background: T.colors.bgSubtle,
            fontSize: pt(T.typeScale.body),
            fontStyle: "italic",
          }}
        >
          “{block.text}”
          {block.attribution && (
            <div
              style={{
                fontSize: pt(T.typeScale.caption),
                fontStyle: "normal",
                color: T.colors.inkSecondary,
                marginTop: 4,
              }}
            >
              —— {block.attribution}
            </div>
          )}
        </div>
      );
    case "mini-chart":
      return (
        <div className="rounded p-2" style={{ background: T.colors.bgSubtle, height: pt(120) }}>
          <PreviewChart spec={block.chart} />
        </div>
      );
  }
}

export function InsightEvidenceLayout({ slide }: { slide: InsightEvidence }) {
  return (
    <>
      <div style={rectToCss(ieGeo.insightCol)}>
        <div className="flex h-full flex-col justify-start gap-3">
          {slide.insights.map((ins, i) => (
            <div key={i}>
              <div
                style={{
                  fontSize: pt(T.typeScale.blockTitle),
                  fontWeight: 700,
                  color: T.colors.primary,
                }}
              >
                ▪ {ins.title}
              </div>
              <p
                style={{
                  fontSize: pt(T.typeScale.body),
                  lineHeight: 1.5,
                  paddingLeft: pt(12),
                  color: T.colors.ink,
                }}
              >
                {ins.text}
              </p>
            </div>
          ))}
        </div>
      </div>
      <div style={rectToCss(ieGeo.evidenceCol)}>
        <div className="flex h-full flex-col gap-2.5">
          {slide.evidence.map((b, i) => (
            <EvidenceBlockView key={i} block={b} />
          ))}
        </div>
      </div>
      {slide.implication && (
        <div
          style={{
            ...rectToCss(ieGeo.implication),
            background: T.colors.primary,
            color: T.colors.inkInverse,
            fontSize: pt(T.typeScale.body),
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            paddingLeft: pt(12),
            paddingRight: pt(12),
            borderRadius: 4,
          }}
        >
          So what：{slide.implication}
        </div>
      )}
    </>
  );
}

export function TwoColumnCompareLayout({ slide }: { slide: TwoColumn }) {
  return (
    <>
      {[
        { geo: tcGeo.leftHeader, label: slide.leftTitle, muted: true },
        { geo: tcGeo.rightHeader, label: slide.rightTitle, muted: false },
      ].map(({ geo, label, muted }, i) => (
        <div
          key={i}
          style={{
            ...rectToCss(geo),
            background: muted ? T.colors.inkSecondary : T.colors.accent,
            color: "#fff",
            fontSize: pt(T.typeScale.blockTitle),
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 4,
          }}
        >
          {label}
        </div>
      ))}
      <div style={rectToCss(tcGeo.rowsArea)}>
        <div className="flex h-full flex-col justify-start gap-1.5 pt-2">
          {slide.rows.map((r, i) => (
            <div key={i} className="flex gap-3" style={{ fontSize: pt(T.typeScale.body) }}>
              <div className="flex-1 rounded px-3 py-2" style={{ background: T.colors.bgSubtle }}>
                {r.dimension && (
                  <span style={{ fontWeight: 700, color: T.colors.inkSecondary, marginRight: 6 }}>
                    {r.dimension}：
                  </span>
                )}
                {r.left}
              </div>
              <div
                className="flex-1 rounded px-3 py-2"
                style={{ background: "#EBF0FF", color: T.colors.ink }}
              >
                {r.dimension && (
                  <span style={{ fontWeight: 700, color: T.colors.accent, marginRight: 6 }}>
                    {r.dimension}：
                  </span>
                )}
                {r.right}
              </div>
            </div>
          ))}
        </div>
      </div>
      {slide.verdict && (
        <div
          style={{
            ...rectToCss(tcGeo.verdict),
            background: T.colors.primary,
            color: "#fff",
            fontSize: pt(T.typeScale.body),
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            paddingLeft: pt(12),
            borderRadius: 4,
          }}
        >
          结论：{slide.verdict}
        </div>
      )}
    </>
  );
}

export function Matrix2x2Layout({ slide }: { slide: Matrix }) {
  return (
    <>
      <div
        style={{
          ...rectToCss(mxGeo.plot),
          border: `1px solid ${T.colors.line}`,
          background: "#fff",
        }}
      >
        {/* 象限分割线 */}
        <div className="absolute left-1/2 top-0 h-full" style={{ borderLeft: `1px dashed ${T.colors.line}` }} />
        <div className="absolute top-1/2 left-0 w-full" style={{ borderTop: `1px dashed ${T.colors.line}` }} />
        {/* 象限标签 */}
        {slide.quadrantLabels &&
          (
            [
              ["topLeft", "2%", "3%"],
              ["topRight", "52%", "3%"],
              ["bottomLeft", "2%", "88%"],
              ["bottomRight", "52%", "88%"],
            ] as const
          ).map(([key, left, top]) => (
            <div
              key={key}
              style={{
                position: "absolute",
                left,
                top,
                fontSize: pt(T.typeScale.caption),
                color: T.colors.inkSecondary,
                fontWeight: 600,
              }}
            >
              {slide.quadrantLabels![key]}
            </div>
          ))}
        {/* 数据点 */}
        {slide.items.map((it, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${it.x * 100}%`,
              top: `${(1 - it.y) * 100}%`,
              transform: "translate(-50%, -50%)",
            }}
          >
            <div
              className="rounded-full px-2.5 py-1 whitespace-nowrap"
              style={{
                background: it.emphasis ? T.colors.accent : T.colors.bgSubtle,
                color: it.emphasis ? "#fff" : T.colors.ink,
                fontSize: pt(T.typeScale.caption + 1),
                fontWeight: it.emphasis ? 700 : 400,
                border: it.emphasis ? "none" : `1px solid ${T.colors.line}`,
              }}
            >
              {it.label}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          ...rectToCss(mxGeo.yAxisLabel),
          writingMode: "vertical-rl",
          transform: "rotate(180deg)",
          fontSize: pt(T.typeScale.caption + 1),
          color: T.colors.inkSecondary,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 600,
        }}
      >
        {slide.yAxis.label}（{slide.yAxis.low} → {slide.yAxis.high}）
      </div>
      <div
        style={{
          ...rectToCss(mxGeo.xAxisLabel),
          fontSize: pt(T.typeScale.caption + 1),
          color: T.colors.inkSecondary,
          textAlign: "center",
          fontWeight: 600,
        }}
      >
        {slide.xAxis.label}（{slide.xAxis.low} → {slide.xAxis.high}）
      </div>
      {slide.takeaway && (
        <div
          style={{
            ...rectToCss(mxGeo.takeaway),
            background: T.colors.bgSubtle,
            borderLeft: `3px solid ${T.colors.accent}`,
            padding: pt(10),
            fontSize: pt(T.typeScale.body),
            borderRadius: 4,
          }}
        >
          {slide.takeaway}
        </div>
      )}
    </>
  );
}

export function TimelineLayout({ slide }: { slide: Timeline }) {
  return (
    <div style={body}>
      <div className="relative flex h-full gap-3 pt-6">
        {/* 横轴 */}
        <div
          className="absolute left-0 right-0"
          style={{ top: pt(10), borderTop: `2px solid ${T.colors.primary}` }}
        />
        {slide.phases.map((ph, i) => (
          <div key={i} className="relative flex-1">
            <div
              className="absolute rounded-full"
              style={{
                top: pt(-14 + 10),
                left: 0,
                width: pt(10),
                height: pt(10),
                background: ph.emphasis ? T.colors.accent : T.colors.primary,
              }}
            />
            <div
              style={{
                fontSize: pt(T.typeScale.caption + 1),
                fontWeight: 700,
                color: T.colors.accent,
                marginTop: pt(6),
              }}
            >
              {ph.period}
            </div>
            <div
              className="mt-1 rounded p-3"
              style={{
                background: ph.emphasis ? "#EBF0FF" : T.colors.bgSubtle,
                border: ph.emphasis ? `1.5px solid ${T.colors.accent}` : "none",
                minHeight: "55%",
              }}
            >
              <div
                style={{
                  fontSize: pt(T.typeScale.blockTitle),
                  fontWeight: 700,
                  color: T.colors.primary,
                }}
              >
                {ph.title}
              </div>
              <ul className="mt-1.5 space-y-1">
                {ph.milestones.map((m, j) => (
                  <li
                    key={j}
                    style={{ fontSize: pt(T.typeScale.body - 1), lineHeight: 1.4 }}
                  >
                    · {m}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartLayout({ slide }: { slide: ChartSlide }) {
  return (
    <>
      <div style={rectToCss(chGeo.chartArea)}>
        <PreviewChart spec={slide.chart} />
        {slide.chart.source && (
          <div
            style={{
              fontSize: pt(T.typeScale.caption - 1),
              color: T.colors.inkSecondary,
            }}
          >
            {slide.chart.unit ? `单位：${slide.chart.unit} · ` : ""}
            {slide.chart.source}
          </div>
        )}
      </div>
      <div style={rectToCss(chGeo.takeaways)}>
        <div className="flex h-full flex-col justify-center gap-3">
          {slide.takeaways.map((t, i) => (
            <div
              key={i}
              className="rounded p-3"
              style={{
                background: T.colors.bgSubtle,
                borderLeft: `3px solid ${T.colors.accent}`,
                fontSize: pt(T.typeScale.body),
                lineHeight: 1.45,
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function TableLayout({ slide }: { slide: TableSlide }) {
  return (
    <>
      <div style={rectToCss(tbGeo.tableArea)}>
        <table className="w-full border-collapse" style={{ fontSize: pt(T.typeScale.body) }}>
          <thead>
            <tr>
              {slide.columns.map((c, i) => (
                <th
                  key={i}
                  className="px-3 py-2 text-left"
                  style={{
                    background: T.colors.primary,
                    color: "#fff",
                    fontWeight: 600,
                  }}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slide.rows.map((row, ri) => (
              <tr
                key={ri}
                style={{
                  background:
                    slide.highlightRow === ri
                      ? "#EBF0FF"
                      : ri % 2
                        ? T.colors.bgSubtle
                        : "#fff",
                  fontWeight: slide.highlightRow === ri ? 600 : 400,
                }}
              >
                {row.map((cell, ci) => (
                  <td
                    key={ci}
                    className="px-3 py-2"
                    style={{ borderBottom: `1px solid ${T.colors.line}` }}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {slide.takeaway && (
        <div
          style={{
            ...rectToCss(tbGeo.takeaway),
            background: T.colors.primary,
            color: "#fff",
            fontSize: pt(T.typeScale.body),
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            paddingLeft: pt(12),
            borderRadius: 4,
          }}
        >
          {slide.takeaway}
        </div>
      )}
    </>
  );
}

export function RecommendationsLayout({ slide }: { slide: Recommendations }) {
  const PRIO_COLOR = { P0: T.colors.negative, P1: T.colors.accent, P2: T.colors.inkSecondary };
  return (
    <div style={body}>
      <div
        className="grid gap-x-3 pb-1"
        style={{
          gridTemplateColumns: "52% 24% 24%",
          fontSize: pt(T.typeScale.caption + 1),
          fontWeight: 700,
          color: T.colors.inkSecondary,
        }}
      >
        <div>行动事项（What）</div>
        <div>责任方（Who）</div>
        <div>时间（When）</div>
      </div>
      <div className="mt-1 flex flex-col gap-2">
        {slide.recommendations.map((r, i) => (
          <div
            key={i}
            className="grid items-center gap-x-3 rounded px-3 py-2.5"
            style={{
              gridTemplateColumns: "52% 24% 24%",
              background: T.colors.bgSubtle,
              fontSize: pt(T.typeScale.body),
            }}
          >
            <div className="flex items-center gap-2">
              {r.priority && (
                <span
                  className="rounded px-1.5 py-0.5 text-white"
                  style={{
                    background: PRIO_COLOR[r.priority],
                    fontSize: pt(T.typeScale.caption - 1),
                    fontWeight: 700,
                  }}
                >
                  {r.priority}
                </span>
              )}
              <span style={{ fontWeight: 600 }}>{r.what}</span>
            </div>
            <div>{r.who}</div>
            <div style={{ color: T.colors.accent, fontWeight: 600 }}>{r.when}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
