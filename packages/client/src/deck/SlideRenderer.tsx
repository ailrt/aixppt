import type { Slide } from "@aixppt/shared";
import { mckinseyTheme as T, titledPage, rectToCss } from "@aixppt/shared";
import { pt } from "./SlideCanvas";
import {
  AgendaLayout,
  CoverLayout,
  KpiBannerLayout,
  QuoteLayout,
  SectionDividerLayout,
} from "./layouts/structural";
import {
  ChartLayout,
  ExecutiveSummaryLayout,
  InsightEvidenceLayout,
  Matrix2x2Layout,
  RecommendationsLayout,
  TableLayout,
  TimelineLayout,
  TwoColumnCompareLayout,
} from "./layouts/content";

export interface EditableHooks {
  /** 直编 kicker/actionTitle/source 后回写 */
  onPatch: (patch: Partial<Pick<Slide, "kicker" | "actionTitle" | "source">>) => void;
}

export function SlideRenderer({
  slide,
  pageNum,
  editable,
}: {
  slide: Slide;
  pageNum: number;
  editable?: EditableHooks;
}) {
  switch (slide.layout) {
    case "cover":
      return <CoverLayout slide={slide} />;
    case "section-divider":
      return <SectionDividerLayout slide={slide} />;
    case "quote":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <QuoteLayout slide={slide} />
        </TitledFrame>
      );
    case "agenda":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <AgendaLayout slide={slide} />
        </TitledFrame>
      );
    case "kpi-banner":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <KpiBannerLayout slide={slide} />
        </TitledFrame>
      );
    case "executive-summary":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <ExecutiveSummaryLayout slide={slide} />
        </TitledFrame>
      );
    case "insight-evidence":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <InsightEvidenceLayout slide={slide} />
        </TitledFrame>
      );
    case "two-column-compare":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <TwoColumnCompareLayout slide={slide} />
        </TitledFrame>
      );
    case "matrix-2x2":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <Matrix2x2Layout slide={slide} />
        </TitledFrame>
      );
    case "timeline":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <TimelineLayout slide={slide} />
        </TitledFrame>
      );
    case "chart":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <ChartLayout slide={slide} />
        </TitledFrame>
      );
    case "table":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <TableLayout slide={slide} />
        </TitledFrame>
      );
    case "recommendations":
      return (
        <TitledFrame slide={slide} pageNum={pageNum} editable={editable}>
          <RecommendationsLayout slide={slide} />
        </TitledFrame>
      );
  }
}

/** 标准内容页框架：kicker + actionTitle + 分隔线 + 来源 + 页码。
 *  editable 时 kicker/actionTitle 可直接点击编辑（blur 保存）。 */
export function TitledFrame({
  slide,
  pageNum,
  editable,
  children,
}: {
  slide: Slide;
  pageNum: number;
  editable?: EditableHooks;
  children: React.ReactNode;
}) {
  const editProps = (field: "kicker" | "actionTitle") =>
    editable
      ? {
          contentEditable: true,
          suppressContentEditableWarning: true,
          onBlur: (e: React.FocusEvent<HTMLDivElement>) =>
            editable.onPatch({ [field]: e.currentTarget.textContent ?? "" }),
          style: { outline: "none", cursor: "text" } as const,
        }
      : {};
  return (
    <div className="absolute inset-0" style={{ color: T.colors.ink }}>
      {(slide.kicker || editable) && (
        <div
          {...editProps("kicker")}
          style={{
            ...rectToCss(titledPage.kicker),
            fontSize: pt(T.typeScale.kicker),
            letterSpacing: "0.08em",
            color: T.colors.accent,
            fontWeight: 600,
            textTransform: "uppercase",
            ...(editable ? { outline: "none", cursor: "text" } : {}),
          }}
        >
          {slide.kicker ?? ""}
        </div>
      )}
      <div
        className="font-heading"
        {...(editable
          ? {
              contentEditable: true,
              suppressContentEditableWarning: true,
              onBlur: (e: React.FocusEvent<HTMLDivElement>) =>
                editable.onPatch({
                  actionTitle: e.currentTarget.textContent ?? "",
                }),
            }
          : {})}
        style={{
          ...rectToCss(titledPage.actionTitle),
          fontSize: pt(T.typeScale.actionTitle),
          fontWeight: 700,
          lineHeight: 1.25,
          color: T.colors.primary,
          ...(editable ? { outline: "none", cursor: "text" } : {}),
        }}
      >
        {slide.actionTitle}
      </div>
      <div
        style={{
          ...rectToCss(titledPage.titleRule),
          borderTop: `2px solid ${T.colors.primary}`,
        }}
      />
      {children}
      {slide.source && (
        <div
          style={{
            ...rectToCss(titledPage.source),
            fontSize: pt(T.typeScale.caption),
            color: T.colors.inkSecondary,
          }}
        >
          资料来源：{slide.source}
        </div>
      )}
      <div
        style={{
          ...rectToCss(titledPage.pageNum),
          fontSize: pt(T.typeScale.caption),
          color: T.colors.inkSecondary,
          textAlign: "right",
        }}
      >
        {pageNum}
      </div>
    </div>
  );
}
