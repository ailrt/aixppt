import type PptxGenJS from "pptxgenjs";
import {
  mckinseyTheme as T,
  rectToInches,
  type ChartSpec,
  type Rect,
} from "@aixppt/shared";

/** '#RRGGBB' → 'RRGGBB'（PptxGenJS 格式） */
export function hex(c: string): string {
  return c.replace(/^#/, "");
}

/** 百分比 Rect → PptxGenJS 英寸坐标 */
export function rIn(r: Rect): { x: number; y: number; w: number; h: number } {
  return rectToInches(r, T.page);
}

export const FONT = T.fonts.eastAsian; // 全部微软雅黑（中英混排统一，见 decisions.md）

export interface TextOpts {
  fontSize?: number;
  bold?: boolean;
  color?: string;
  align?: "left" | "center" | "right";
  valign?: "top" | "middle" | "bottom";
  fill?: string;
  lineSpacing?: number;
  italic?: boolean;
  charSpacing?: number;
}

/** addText 简化封装：统一字体、颜色 hex 处理 */
export function text(
  slide: PptxGenJS.Slide,
  str: string | PptxGenJS.TextProps[],
  rect: Rect,
  opts: TextOpts = {},
) {
  slide.addText(str as string, {
    ...rIn(rect),
    fontFace: FONT,
    fontSize: opts.fontSize ?? T.typeScale.body,
    bold: opts.bold,
    italic: opts.italic,
    color: hex(opts.color ?? T.colors.ink),
    align: opts.align ?? "left",
    valign: opts.valign ?? "top",
    fill: opts.fill ? { color: hex(opts.fill) } : undefined,
    lineSpacingMultiple: opts.lineSpacing ?? 1.2,
    charSpacing: opts.charSpacing,
  });
}

export function rect(
  slide: PptxGenJS.Slide,
  pptx: PptxGenJS,
  r: Rect,
  opts: { fill?: string; line?: string; lineWidth?: number; rounded?: boolean },
) {
  slide.addShape(
    opts.rounded ? pptx.ShapeType.roundRect : pptx.ShapeType.rect,
    {
      ...rIn(r),
      fill: opts.fill ? { color: hex(opts.fill) } : { type: "none" },
      line: opts.line
        ? { color: hex(opts.line), width: opts.lineWidth ?? 1 }
        : { type: "none" },
      rectRadius: opts.rounded ? 0.05 : undefined,
    },
  );
}

export function line(
  slide: PptxGenJS.Slide,
  pptx: PptxGenJS,
  from: { x: number; y: number },
  to: { x: number; y: number },
  opts: { color?: string; width?: number; dash?: "solid" | "dash" } = {},
) {
  const x = (Math.min(from.x, to.x) / 100) * T.page.wIn;
  const y = (Math.min(from.y, to.y) / 100) * T.page.hIn;
  const w = (Math.abs(to.x - from.x) / 100) * T.page.wIn;
  const h = (Math.abs(to.y - from.y) / 100) * T.page.hIn;
  slide.addShape(pptx.ShapeType.line, {
    x,
    y,
    w,
    h,
    line: {
      color: hex(opts.color ?? T.colors.line),
      width: opts.width ?? 1,
      dashType: opts.dash === "dash" ? "dash" : "solid",
    },
  });
}

/** ChartSpec → 原生 PPTX 图表（与预览同一套配色/强调/waterfall 规则） */
export function chart(
  slide: PptxGenJS.Slide,
  pptx: PptxGenJS,
  spec: ChartSpec,
  r: Rect,
) {
  const pos = rIn(r);
  const palette = T.colors.chartPalette.map(hex);
  const common = {
    ...pos,
    chartColors: palette,
    catAxisLabelFontFace: FONT,
    valAxisLabelFontFace: FONT,
    dataLabelFontFace: FONT,
    legendFontFace: FONT,
    catAxisLabelFontSize: 10,
    valAxisLabelFontSize: 10,
    legendFontSize: 10,
    showLegend: spec.series.length > 1,
    legendPos: "b" as const,
    valGridLine: { color: hex(T.colors.line), style: "solid" as const, size: 0.5 },
    catGridLine: { style: "none" as const },
  };

  if (spec.chartType === "pie" || spec.chartType === "doughnut") {
    slide.addChart(
      spec.chartType === "pie" ? pptx.ChartType.pie : pptx.ChartType.doughnut,
      [
        {
          name: spec.series[0]?.name ?? "",
          labels: spec.categories,
          values: spec.series[0]?.values ?? [],
        },
      ],
      {
        ...common,
        showLegend: true,
        showPercent: true,
        dataLabelFontSize: 10,
      },
    );
    return;
  }

  if (spec.chartType === "waterfall") {
    // 透明（白）底座 + 增量柱，与预览同算法
    const vals = spec.series[0]?.values ?? [];
    let cum = 0;
    const base: number[] = [];
    const delta: number[] = [];
    for (const v of vals) {
      base.push(v >= 0 ? cum : cum + v);
      delta.push(Math.abs(v));
      cum += v;
    }
    slide.addChart(
      pptx.ChartType.bar,
      [
        { name: "_base", labels: spec.categories, values: base },
        { name: spec.series[0]?.name ?? "变化", labels: spec.categories, values: delta },
      ],
      {
        ...common,
        barDir: "col",
        barGrouping: "stacked",
        chartColors: ["FFFFFF", hex(T.colors.accent)],
        showLegend: false,
      },
    );
    return;
  }

  /* 单系列 + highlight：拆成「其他/重点」两个堆叠系列实现单点强调（与预览等效） */
  if (
    spec.highlight &&
    spec.series.length === 1 &&
    (spec.chartType === "column" || spec.chartType === "bar")
  ) {
    const vals = spec.series[0].values;
    const hi = spec.highlight.categoryIndex;
    const muted = vals.map((v, i) => (i === hi ? 0 : v));
    const focus = vals.map((v, i) => (i === hi ? v : 0));
    slide.addChart(
      pptx.ChartType.bar,
      [
        { name: spec.series[0].name, labels: spec.categories, values: muted },
        { name: "重点", labels: spec.categories, values: focus },
      ],
      {
        ...common,
        barDir: spec.chartType === "bar" ? "bar" : "col",
        barGrouping: "stacked",
        chartColors: [hex(T.colors.chartMuted), hex(T.colors.accent)],
        showLegend: false,
      },
    );
    return;
  }

  const typeMap = {
    column: pptx.ChartType.bar,
    bar: pptx.ChartType.bar,
    "stacked-column": pptx.ChartType.bar,
    line: pptx.ChartType.line,
    area: pptx.ChartType.area,
  } as const;

  slide.addChart(
    typeMap[spec.chartType],
    spec.series.map((s) => ({
      name: s.name,
      labels: spec.categories,
      values: s.values,
    })),
    {
      ...common,
      barDir: spec.chartType === "bar" ? "bar" : "col",
      barGrouping: spec.chartType === "stacked-column" ? "stacked" : "clustered",
      lineSize: spec.chartType === "line" ? 2.5 : undefined,
    },
  );
}
