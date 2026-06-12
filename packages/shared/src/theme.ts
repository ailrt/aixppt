/**
 * 主题 token：HTML 预览与 PPTX 导出共同消费的唯一真源。
 * 尺寸单位：字号 pt（导出直接用；预览按 PREVIEW_PX_PER_PT 换算），
 * 页面英寸（导出用），布局位置一律百分比（见 layout-geometry）。
 */

export interface ThemeTokens {
  name: string;
  colors: {
    primary: string; // 深海军蓝：标题、强调底色
    accent: string; // 麦肯锡电光蓝：图表主色、强调
    accentLight: string;
    positive: string;
    negative: string;
    ink: string; // 正文
    inkSecondary: string;
    inkInverse: string; // 深底上的文字
    line: string;
    bg: string;
    bgSubtle: string;
    chartPalette: string[];
    chartMuted: string; // 非强调系列的灰
  };
  fonts: {
    /** PPTX fontFace 直接使用；预览端做近似 font-family 栈 */
    eastAsian: string;
    latinHeading: string;
    latinBody: string;
  };
  /** pt */
  typeScale: {
    kicker: number;
    actionTitle: number;
    sectionTitle: number;
    coverTitle: number;
    blockTitle: number;
    body: number;
    caption: number;
    kpi: number;
    quote: number;
  };
  page: {
    wIn: number;
    hIn: number;
    /** 左右页边距，页面宽度的百分比 */
    marginXPct: number;
    marginTopPct: number;
    /** kicker + actionTitle 标题区高度百分比 */
    titleBlockHPct: number;
    /** 底部来源/页码区起始位置百分比 */
    footerYPct: number;
  };
}

export const mckinseyTheme: ThemeTokens = {
  name: "mckinsey-blue",
  colors: {
    primary: "#051C2C",
    accent: "#2251FF",
    accentLight: "#AAC6FF",
    positive: "#00A38D",
    negative: "#E5546C",
    ink: "#121212",
    inkSecondary: "#4D4D4D",
    inkInverse: "#FFFFFF",
    line: "#D6D6D6",
    bg: "#FFFFFF",
    bgSubtle: "#F0F2F5",
    chartPalette: [
      "#2251FF",
      "#051C2C",
      "#AAC6FF",
      "#00A38D",
      "#8C9BAC",
      "#E5546C",
    ],
    chartMuted: "#C9CFD6",
  },
  fonts: {
    eastAsian: "微软雅黑",
    latinHeading: "Georgia",
    latinBody: "Arial",
  },
  typeScale: {
    kicker: 11,
    actionTitle: 20,
    sectionTitle: 32,
    coverTitle: 36,
    blockTitle: 14,
    body: 13,
    caption: 9.5,
    kpi: 44,
    quote: 24,
  },
  page: {
    wIn: 13.333,
    hIn: 7.5,
    marginXPct: 5.5,
    marginTopPct: 6.5,
    titleBlockHPct: 17,
    footerYPct: 94,
  },
};

/** 预览逻辑画布：720px 高 ⇒ 1 pt ≈ 1.28 px（96dpi: 7.5in*96=720px, 1pt=1/72in*96px=1.333px，
 *  但720px 画布下 7.5in→720px 即 96px/in，1pt = 96/72 = 1.3333px） */
export const PREVIEW_CANVAS_H = 720;
export const PREVIEW_CANVAS_W = 1280;
export const PREVIEW_PX_PER_PT = 96 / 72;

export const themes: Record<string, ThemeTokens> = {
  "mckinsey-blue": mckinseyTheme,
};

export function getTheme(name?: string): ThemeTokens {
  return themes[name ?? "mckinsey-blue"] ?? mckinseyTheme;
}
