/**
 * 每种 layout 的区块几何，百分比坐标系（相对整页）。
 * React 布局组件与 PPTX renderer 各自消费同一份常量，保证所见即所得。
 */

export interface Rect {
  x: number; // 左，页面宽度 %
  y: number; // 上，页面高度 %
  w: number;
  h: number;
}

/** 标准内容页公共区块（带 kicker + actionTitle 的页面） */
export const titledPage = {
  kicker: { x: 5.5, y: 6.5, w: 89, h: 4 } as Rect,
  actionTitle: { x: 5.5, y: 11, w: 89, h: 12 } as Rect,
  /** 标题下分隔线 */
  titleRule: { x: 5.5, y: 23.5, w: 89, h: 0 } as Rect,
  /** 主内容区 */
  body: { x: 5.5, y: 26.5, w: 89, h: 64 } as Rect,
  source: { x: 5.5, y: 94, w: 70, h: 4 } as Rect,
  pageNum: { x: 90, y: 94, w: 4.5, h: 4 } as Rect,
};

export const cover = {
  accentBar: { x: 0, y: 0, w: 100, h: 1.6 } as Rect,
  title: { x: 8, y: 32, w: 84, h: 18 } as Rect,
  subtitle: { x: 8, y: 52, w: 84, h: 8 } as Rect,
  metaLine: { x: 8, y: 80, w: 84, h: 6 } as Rect,
};

export const sectionDivider = {
  number: { x: 8, y: 30, w: 20, h: 18 } as Rect,
  title: { x: 8, y: 50, w: 70, h: 14 } as Rect,
};

export const executiveSummary = {
  /** body 内逐条排布，每条高度 = body.h / n */
  labelW: 7, // 编号圆/标签宽 %
};

export const insightEvidence = {
  insightCol: { x: 5.5, y: 26.5, w: 42, h: 56 } as Rect,
  evidenceCol: { x: 51, y: 26.5, w: 43.5, h: 56 } as Rect,
  implication: { x: 5.5, y: 84.5, w: 89, h: 7.5 } as Rect,
};

export const twoColumnCompare = {
  leftHeader: { x: 5.5, y: 26.5, w: 43.5, h: 6 } as Rect,
  rightHeader: { x: 51, y: 26.5, w: 43.5, h: 6 } as Rect,
  rowsArea: { x: 5.5, y: 33.5, w: 89, h: 49 } as Rect,
  verdict: { x: 5.5, y: 84.5, w: 89, h: 7.5 } as Rect,
};

export const matrix2x2 = {
  plot: { x: 12, y: 27, w: 60, h: 56 } as Rect,
  yAxisLabel: { x: 4, y: 27, w: 7, h: 56 } as Rect,
  xAxisLabel: { x: 12, y: 85, w: 60, h: 5 } as Rect,
  takeaway: { x: 75, y: 27, w: 19.5, h: 56 } as Rect,
};

export const timeline = {
  /** phases 在 body 内水平均分；轴线 y 位置 */
  axisY: 38,
  body: titledPage.body,
};

export const chartPage = {
  chartArea: { x: 5.5, y: 26.5, w: 58, h: 62 } as Rect,
  takeaways: { x: 66.5, y: 26.5, w: 28, h: 62 } as Rect,
};

export const tablePage = {
  tableArea: { x: 5.5, y: 26.5, w: 89, h: 56 } as Rect,
  takeaway: { x: 5.5, y: 84.5, w: 89, h: 7.5 } as Rect,
};

export const quotePage = {
  mark: { x: 8, y: 22, w: 10, h: 14 } as Rect,
  quote: { x: 12, y: 34, w: 76, h: 30 } as Rect,
  attribution: { x: 12, y: 68, w: 76, h: 6 } as Rect,
  context: { x: 12, y: 75, w: 76, h: 10 } as Rect,
};

export const recommendations = {
  /** what/who/when 三列在 body 内的宽度占比 */
  colSplit: [52, 24, 24],
  body: titledPage.body,
};

export const kpiBanner = {
  kpiRow: { x: 5.5, y: 30, w: 89, h: 34 } as Rect,
  narrative: { x: 5.5, y: 70, w: 89, h: 16 } as Rect,
};

/** 百分比 Rect → PPTX 英寸坐标 */
export function rectToInches(
  r: Rect,
  page: { wIn: number; hIn: number },
): { x: number; y: number; w: number; h: number } {
  return {
    x: (r.x / 100) * page.wIn,
    y: (r.y / 100) * page.hIn,
    w: (r.w / 100) * page.wIn,
    h: (r.h / 100) * page.hIn,
  };
}

/** 百分比 Rect → CSS（绝对定位，百分比直接用） */
export function rectToCss(r: Rect): {
  left: string;
  top: string;
  width: string;
  height: string;
  position: "absolute";
} {
  return {
    position: "absolute",
    left: `${r.x}%`,
    top: `${r.y}%`,
    width: `${r.w}%`,
    height: `${r.h}%`,
  };
}
