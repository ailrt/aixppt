import PptxGenJS from "pptxgenjs";
import {
  mckinseyTheme as T,
  titledPage,
  cover as coverGeo,
  sectionDivider as sdGeo,
  insightEvidence as ieGeo,
  twoColumnCompare as tcGeo,
  matrix2x2 as mxGeo,
  chartPage as chGeo,
  tablePage as tbGeo,
  quotePage as qGeo,
  kpiBanner as kpiGeo,
  type Deck,
  type Slide,
  type Rect,
  type EvidenceBlock,
} from "@aixppt/shared";
import { FONT, chart, hex, line, rIn, rect, text } from "./pptx-helpers.js";

/* ---- 区块切分工具 ---- */

function splitV(r: Rect, n: number, gap = 1.2): Rect[] {
  const h = (r.h - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({
    x: r.x,
    y: r.y + i * (h + gap),
    w: r.w,
    h,
  }));
}

function splitH(r: Rect, n: number, gap = 1.2): Rect[] {
  const w = (r.w - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({
    x: r.x + i * (w + gap),
    y: r.y,
    w,
    h: r.h,
  }));
}

function inset(r: Rect, dx: number, dy: number): Rect {
  return { x: r.x + dx, y: r.y + dy, w: r.w - dx * 2, h: r.h - dy * 2 };
}

/* ---- 标准页框架 ---- */

function titledFrame(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  s: Slide,
  pageNum: number,
) {
  if (s.kicker) {
    text(slide, s.kicker.toUpperCase(), titledPage.kicker, {
      fontSize: T.typeScale.kicker,
      color: T.colors.accent,
      bold: true,
      charSpacing: 2,
    });
  }
  text(slide, s.actionTitle, titledPage.actionTitle, {
    fontSize: T.typeScale.actionTitle,
    bold: true,
    color: T.colors.primary,
  });
  line(
    slide,
    pptx,
    { x: titledPage.titleRule.x, y: titledPage.titleRule.y },
    { x: titledPage.titleRule.x + titledPage.titleRule.w, y: titledPage.titleRule.y },
    { color: T.colors.primary, width: 1.5 },
  );
  if (s.source) {
    text(slide, `资料来源：${s.source}`, titledPage.source, {
      fontSize: T.typeScale.caption,
      color: T.colors.inkSecondary,
    });
  }
  text(slide, String(pageNum), titledPage.pageNum, {
    fontSize: T.typeScale.caption,
    color: T.colors.inkSecondary,
    align: "right",
  });
}

/* ---- 各 layout 渲染器 ---- */

type S<L extends Slide["layout"]> = Extract<Slide, { layout: L }>;

function renderCover(pptx: PptxGenJS, slide: PptxGenJS.Slide, s: S<"cover">) {
  slide.background = { color: hex(T.colors.primary) };
  rect(slide, pptx, coverGeo.accentBar, { fill: T.colors.accent });
  text(slide, s.actionTitle, coverGeo.title, {
    fontSize: T.typeScale.coverTitle,
    bold: true,
    color: T.colors.inkInverse,
  });
  if (s.subtitle) {
    text(slide, s.subtitle, coverGeo.subtitle, {
      fontSize: T.typeScale.blockTitle + 2,
      color: T.colors.accentLight,
    });
  }
  const metaStr = [s.client, s.presenter, s.date].filter(Boolean).join("  ·  ");
  if (metaStr) {
    text(slide, metaStr, coverGeo.metaLine, {
      fontSize: T.typeScale.body,
      color: "#9FB3C8",
    });
  }
}

function renderSectionDivider(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  s: S<"section-divider">,
) {
  slide.background = { color: hex(T.colors.bgSubtle) };
  text(slide, s.sectionNumber, sdGeo.number, {
    fontSize: 72,
    bold: true,
    color: T.colors.accent,
  });
  text(slide, s.sectionTitle, sdGeo.title, {
    fontSize: T.typeScale.sectionTitle,
    bold: true,
    color: T.colors.primary,
  });
  line(slide, pptx, { x: 8, y: 68 }, { x: 20, y: 68 }, { color: T.colors.accent, width: 2.5 });
  text(slide, s.actionTitle, { x: 8, y: 70, w: 60, h: 8 }, {
    fontSize: T.typeScale.body,
    color: T.colors.inkSecondary,
  });
}

function renderExecutiveSummary(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  s: S<"executive-summary">,
) {
  const rows = splitV(titledPage.body, s.points.length, 2);
  s.points.forEach((p, i) => {
    const row = rows[i];
    const badge: Rect = { x: row.x, y: row.y, w: 3, h: 3 * (T.page.wIn / T.page.hIn) * 0.56 };
    slide.addShape(pptx.ShapeType.ellipse, {
      ...rIn({ x: row.x, y: row.y, w: 2.4, h: 2.4 * (16 / 9) }),
      fill: { color: hex(T.colors.accent) },
      line: { type: "none" },
    });
    text(slide, p.label, { x: row.x, y: row.y + 0.6, w: 2.4, h: 3.5 }, {
      fontSize: T.typeScale.blockTitle,
      bold: true,
      color: "#FFFFFF",
      align: "center",
    });
    void badge;
    const textRect: Rect = { x: row.x + 3.5, y: row.y, w: row.w - 3.5, h: row.h };
    const runs: PptxGenJS.TextProps[] = [
      { text: p.text, options: { fontSize: T.typeScale.body + 1, color: hex(T.colors.ink) } },
    ];
    if (p.refSection) {
      runs.push({
        text: `   → ${p.refSection}`,
        options: { fontSize: T.typeScale.caption, color: hex(T.colors.accent) },
      });
    }
    text(slide, runs, textRect, {});
  });
}

function renderAgenda(pptx: PptxGenJS, slide: PptxGenJS.Slide, s: S<"agenda">) {
  const area: Rect = { ...titledPage.body, w: titledPage.body.w * 0.68 };
  const rows = splitV(area, s.items.length, 1.6);
  s.items.forEach((item, i) => {
    const active = s.activeIndex === i;
    rect(slide, pptx, rows[i], {
      fill: active ? T.colors.primary : T.colors.bgSubtle,
      rounded: true,
    });
    const runs: PptxGenJS.TextProps[] = [
      {
        text: `${String(i + 1).padStart(2, "0")}  `,
        options: {
          fontSize: T.typeScale.blockTitle + 4,
          bold: true,
          color: hex(active ? T.colors.accentLight : T.colors.accent),
        },
      },
      {
        text: item,
        options: {
          fontSize: T.typeScale.body + 2,
          color: hex(active ? T.colors.inkInverse : T.colors.ink),
        },
      },
    ];
    text(slide, runs, inset(rows[i], 2, 0), { valign: "middle" });
  });
}

function evidenceBlockText(b: EvidenceBlock): PptxGenJS.TextProps[] {
  switch (b.type) {
    case "big-number":
      return [
        {
          text: `${b.value}\n`,
          options: { fontSize: T.typeScale.kpi - 12, bold: true, color: hex(T.colors.accent) },
        },
        {
          text: b.label,
          options: { fontSize: T.typeScale.caption + 1, color: hex(T.colors.inkSecondary) },
        },
      ];
    case "fact":
      return [
        ...(b.title
          ? [
              {
                text: `${b.title}\n`,
                options: { fontSize: T.typeScale.body, bold: true, color: hex(T.colors.primary) },
              },
            ]
          : []),
        { text: b.text, options: { fontSize: T.typeScale.body, color: hex(T.colors.ink) } },
      ];
    case "quote":
      return [
        {
          text: `“${b.text}”`,
          options: { fontSize: T.typeScale.body, italic: true, color: hex(T.colors.ink) },
        },
        ...(b.attribution
          ? [
              {
                text: `\n—— ${b.attribution}`,
                options: { fontSize: T.typeScale.caption, color: hex(T.colors.inkSecondary) },
              },
            ]
          : []),
      ];
    case "mini-chart":
      return [];
  }
}

function renderInsightEvidence(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  s: S<"insight-evidence">,
) {
  // 左：观点
  const insightRows = splitV(ieGeo.insightCol, Math.max(s.insights.length, 2), 2);
  s.insights.forEach((ins, i) => {
    const runs: PptxGenJS.TextProps[] = [
      {
        text: `▪ ${ins.title}\n`,
        options: { fontSize: T.typeScale.blockTitle, bold: true, color: hex(T.colors.primary) },
      },
      { text: ins.text, options: { fontSize: T.typeScale.body, color: hex(T.colors.ink) } },
    ];
    text(slide, runs, insightRows[i], {});
  });
  // 右：证据块
  const evRows = splitV(ieGeo.evidenceCol, s.evidence.length, 1.6);
  s.evidence.forEach((b, i) => {
    rect(slide, pptx, evRows[i], { fill: T.colors.bgSubtle, rounded: true });
    if (b.type === "mini-chart") {
      chart(slide, pptx, b.chart, inset(evRows[i], 1, 1));
    } else {
      text(slide, evidenceBlockText(b), inset(evRows[i], 1.2, 1.2), { valign: "middle" });
    }
  });
  // 底部 So-what
  if (s.implication) {
    rect(slide, pptx, ieGeo.implication, { fill: T.colors.primary, rounded: true });
    text(slide, `So what：${s.implication}`, inset(ieGeo.implication, 1.2, 0), {
      fontSize: T.typeScale.body,
      bold: true,
      color: T.colors.inkInverse,
      valign: "middle",
    });
  }
}

function renderTwoColumnCompare(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  s: S<"two-column-compare">,
) {
  rect(slide, pptx, tcGeo.leftHeader, { fill: T.colors.inkSecondary, rounded: true });
  text(slide, s.leftTitle, tcGeo.leftHeader, {
    fontSize: T.typeScale.blockTitle,
    bold: true,
    color: "#FFFFFF",
    align: "center",
    valign: "middle",
  });
  rect(slide, pptx, tcGeo.rightHeader, { fill: T.colors.accent, rounded: true });
  text(slide, s.rightTitle, tcGeo.rightHeader, {
    fontSize: T.typeScale.blockTitle,
    bold: true,
    color: "#FFFFFF",
    align: "center",
    valign: "middle",
  });

  const rows = splitV(tcGeo.rowsArea, s.rows.length, 1.2);
  s.rows.forEach((r, i) => {
    const [left, right] = splitH(rows[i], 2, 1.2);
    rect(slide, pptx, left, { fill: T.colors.bgSubtle, rounded: true });
    rect(slide, pptx, right, { fill: "#EBF0FF", rounded: true });
    const mk = (val: string, dimColor: string): PptxGenJS.TextProps[] => [
      ...(r.dimension
        ? [
            {
              text: `${r.dimension}：`,
              options: { fontSize: T.typeScale.body, bold: true, color: hex(dimColor) },
            },
          ]
        : []),
      { text: val, options: { fontSize: T.typeScale.body, color: hex(T.colors.ink) } },
    ];
    text(slide, mk(r.left, T.colors.inkSecondary), inset(left, 1.2, 0), { valign: "middle" });
    text(slide, mk(r.right, T.colors.accent), inset(right, 1.2, 0), { valign: "middle" });
  });

  if (s.verdict) {
    rect(slide, pptx, tcGeo.verdict, { fill: T.colors.primary, rounded: true });
    text(slide, `结论：${s.verdict}`, inset(tcGeo.verdict, 1.2, 0), {
      fontSize: T.typeScale.body,
      bold: true,
      color: T.colors.inkInverse,
      valign: "middle",
    });
  }
}

function renderMatrix2x2(pptx: PptxGenJS, slide: PptxGenJS.Slide, s: S<"matrix-2x2">) {
  const p = mxGeo.plot;
  rect(slide, pptx, p, { fill: "#FFFFFF", line: T.colors.line });
  // 象限虚线
  line(slide, pptx, { x: p.x + p.w / 2, y: p.y }, { x: p.x + p.w / 2, y: p.y + p.h }, { dash: "dash" });
  line(slide, pptx, { x: p.x, y: p.y + p.h / 2 }, { x: p.x + p.w, y: p.y + p.h / 2 }, { dash: "dash" });
  // 象限标签
  if (s.quadrantLabels) {
    const q = s.quadrantLabels;
    const lbls: [string, Rect][] = [
      [q.topLeft, { x: p.x + 1, y: p.y + 1, w: p.w / 2 - 2, h: 3.5 }],
      [q.topRight, { x: p.x + p.w / 2 + 1, y: p.y + 1, w: p.w / 2 - 2, h: 3.5 }],
      [q.bottomLeft, { x: p.x + 1, y: p.y + p.h - 4.5, w: p.w / 2 - 2, h: 3.5 }],
      [q.bottomRight, { x: p.x + p.w / 2 + 1, y: p.y + p.h - 4.5, w: p.w / 2 - 2, h: 3.5 }],
    ];
    for (const [t, r] of lbls) {
      text(slide, t, r, {
        fontSize: T.typeScale.caption,
        bold: true,
        color: T.colors.inkSecondary,
      });
    }
  }
  // 数据点（圆角胶囊文本框）
  for (const it of s.items) {
    const w = Math.max(8, it.label.length * 1.3 + 3);
    const h = 4.2;
    const r: Rect = {
      x: p.x + it.x * p.w - w / 2,
      y: p.y + (1 - it.y) * p.h - h / 2,
      w,
      h,
    };
    slide.addShape(pptx.ShapeType.roundRect, {
      ...rIn(r),
      rectRadius: 0.08,
      fill: { color: hex(it.emphasis ? T.colors.accent : T.colors.bgSubtle) },
      line: it.emphasis ? { type: "none" } : { color: hex(T.colors.line), width: 0.75 },
    });
    text(slide, it.label, r, {
      fontSize: T.typeScale.caption + 1,
      bold: !!it.emphasis,
      color: it.emphasis ? "#FFFFFF" : T.colors.ink,
      align: "center",
      valign: "middle",
    });
  }
  // 轴标签（Y 轴竖排，与预览一致）
  slide.addText(`${s.yAxis.label}（${s.yAxis.low} → ${s.yAxis.high}）`, {
    ...rIn({
      x: mxGeo.yAxisLabel.x - 4,
      y: mxGeo.yAxisLabel.y + mxGeo.yAxisLabel.h / 2 - 2.5,
      w: mxGeo.yAxisLabel.w + 10,
      h: 5,
    }),
    rotate: 270,
    fontFace: FONT,
    fontSize: T.typeScale.caption + 1,
    bold: true,
    color: hex(T.colors.inkSecondary),
    align: "center",
    valign: "middle",
  });
  text(slide, `${s.xAxis.label}（${s.xAxis.low} → ${s.xAxis.high}）`, mxGeo.xAxisLabel, {
    fontSize: T.typeScale.caption + 1,
    bold: true,
    color: T.colors.inkSecondary,
    align: "center",
  });
  if (s.takeaway) {
    rect(slide, pptx, mxGeo.takeaway, { fill: T.colors.bgSubtle, rounded: true });
    text(slide, s.takeaway, inset(mxGeo.takeaway, 1.2, 1.2), {
      fontSize: T.typeScale.body,
    });
  }
}

function renderTimeline(pptx: PptxGenJS, slide: PptxGenJS.Slide, s: S<"timeline">) {
  const body = titledPage.body;
  const axisY = body.y + 4;
  line(slide, pptx, { x: body.x, y: axisY }, { x: body.x + body.w, y: axisY }, {
    color: T.colors.primary,
    width: 2,
  });
  const cols = splitH({ ...body, y: body.y, h: body.h }, s.phases.length, 1.5);
  s.phases.forEach((ph, i) => {
    const col = cols[i];
    // 节点圆
    slide.addShape(pptx.ShapeType.ellipse, {
      ...rIn({ x: col.x, y: axisY - 1, w: 1.2, h: 1.2 * (16 / 9) }),
      fill: { color: hex(ph.emphasis ? T.colors.accent : T.colors.primary) },
      line: { type: "none" },
    });
    text(slide, ph.period, { x: col.x, y: axisY + 2.2, w: col.w, h: 3.5 }, {
      fontSize: T.typeScale.caption + 1,
      bold: true,
      color: T.colors.accent,
    });
    const card: Rect = { x: col.x, y: axisY + 6, w: col.w, h: body.y + body.h - axisY - 7 };
    rect(slide, pptx, card, {
      fill: ph.emphasis ? "#EBF0FF" : T.colors.bgSubtle,
      line: ph.emphasis ? T.colors.accent : undefined,
      lineWidth: 1.2,
      rounded: true,
    });
    const runs: PptxGenJS.TextProps[] = [
      {
        text: `${ph.title}\n`,
        options: { fontSize: T.typeScale.blockTitle, bold: true, color: hex(T.colors.primary) },
      },
      ...ph.milestones.map((m) => ({
        text: `· ${m}\n`,
        options: { fontSize: T.typeScale.body - 1, color: hex(T.colors.ink) },
      })),
    ];
    text(slide, runs, inset(card, 1.2, 1.2), {});
  });
}

function renderChart(pptx: PptxGenJS, slide: PptxGenJS.Slide, s: S<"chart">) {
  chart(slide, pptx, s.chart, { ...chGeo.chartArea, h: chGeo.chartArea.h - 4 });
  if (s.chart.unit || s.chart.source) {
    text(
      slide,
      `${s.chart.unit ? `单位：${s.chart.unit}` : ""}${s.chart.unit && s.chart.source ? " · " : ""}${s.chart.source ?? ""}`,
      { x: chGeo.chartArea.x, y: chGeo.chartArea.y + chGeo.chartArea.h - 3.5, w: chGeo.chartArea.w, h: 3.5 },
      { fontSize: T.typeScale.caption - 1, color: T.colors.inkSecondary },
    );
  }
  const rows = splitV(chGeo.takeaways, Math.max(s.takeaways.length, 2), 2);
  s.takeaways.forEach((t, i) => {
    rect(slide, pptx, rows[i], { fill: T.colors.bgSubtle, rounded: true });
    line(
      slide,
      pptx,
      { x: rows[i].x, y: rows[i].y },
      { x: rows[i].x, y: rows[i].y + rows[i].h },
      { color: T.colors.accent, width: 2.5 },
    );
    text(slide, t, inset(rows[i], 1.4, 0.8), { fontSize: T.typeScale.body, valign: "middle" });
  });
}

function renderTable(pptx: PptxGenJS, slide: PptxGenJS.Slide, s: S<"table">) {
  const pos = rIn(tbGeo.tableArea);
  const header: PptxGenJS.TableRow = s.columns.map((c) => ({
    text: c,
    options: {
      fill: { color: hex(T.colors.primary) },
      color: "FFFFFF",
      bold: true,
      fontFace: FONT,
      fontSize: T.typeScale.body,
      valign: "middle",
    },
  }));
  const rows: PptxGenJS.TableRow[] = s.rows.map((row, ri) =>
    row.map((cell) => ({
      text: cell,
      options: {
        fill: {
          color: hex(
            s.highlightRow === ri ? "#EBF0FF" : ri % 2 ? T.colors.bgSubtle : "#FFFFFF",
          ),
        },
        bold: s.highlightRow === ri,
        fontFace: FONT,
        fontSize: T.typeScale.body,
        color: hex(T.colors.ink),
        valign: "middle",
      },
    })),
  );
  slide.addTable([header, ...rows], {
    ...pos,
    border: { type: "solid", color: hex(T.colors.line), pt: 0.5 },
    autoPage: false,
    rowH: pos.h / (s.rows.length + 1),
  });
  if (s.takeaway) {
    rect(slide, pptx, tbGeo.takeaway, { fill: T.colors.primary, rounded: true });
    text(slide, s.takeaway, inset(tbGeo.takeaway, 1.2, 0), {
      fontSize: T.typeScale.body,
      bold: true,
      color: T.colors.inkInverse,
      valign: "middle",
    });
  }
}

function renderQuote(pptx: PptxGenJS, slide: PptxGenJS.Slide, s: S<"quote">) {
  text(slide, "“", qGeo.mark, { fontSize: 96, color: T.colors.accentLight });
  text(slide, s.quote, qGeo.quote, {
    fontSize: T.typeScale.quote,
    bold: true,
    color: T.colors.primary,
    lineSpacing: 1.5,
  });
  text(slide, `—— ${s.attribution}`, qGeo.attribution, {
    fontSize: T.typeScale.body,
    bold: true,
    color: T.colors.accent,
  });
  if (s.context) {
    text(slide, s.context, qGeo.context, {
      fontSize: T.typeScale.caption + 1,
      color: T.colors.inkSecondary,
    });
  }
}

function renderRecommendations(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  s: S<"recommendations">,
) {
  const body = titledPage.body;
  const colW = [0.52, 0.24, 0.24];
  const headers = ["行动事项（What）", "责任方（Who）", "时间（When）"];
  let cx = body.x;
  headers.forEach((h, i) => {
    text(slide, h, { x: cx, y: body.y, w: body.w * colW[i], h: 3.5 }, {
      fontSize: T.typeScale.caption + 1,
      bold: true,
      color: T.colors.inkSecondary,
    });
    cx += body.w * colW[i];
  });
  const rowsArea: Rect = { ...body, y: body.y + 4.5, h: body.h - 4.5 };
  const rows = splitV(rowsArea, s.recommendations.length, 1.4);
  const PRIO: Record<string, string> = {
    P0: T.colors.negative,
    P1: T.colors.accent,
    P2: T.colors.inkSecondary,
  };
  s.recommendations.forEach((r, i) => {
    rect(slide, pptx, rows[i], { fill: T.colors.bgSubtle, rounded: true });
    let x = rows[i].x;
    const whatRuns: PptxGenJS.TextProps[] = [
      ...(r.priority
        ? [
            {
              text: `${r.priority} `,
              options: {
                fontSize: T.typeScale.caption,
                bold: true,
                color: hex(PRIO[r.priority] ?? T.colors.accent),
              },
            },
          ]
        : []),
      { text: r.what, options: { fontSize: T.typeScale.body, bold: true, color: hex(T.colors.ink) } },
    ];
    text(slide, whatRuns, { x: x + 1.2, y: rows[i].y, w: rows[i].w * colW[0] - 1.5, h: rows[i].h }, { valign: "middle" });
    x += rows[i].w * colW[0];
    text(slide, r.who, { x, y: rows[i].y, w: rows[i].w * colW[1], h: rows[i].h }, {
      fontSize: T.typeScale.body,
      valign: "middle",
    });
    x += rows[i].w * colW[1];
    text(slide, r.when, { x, y: rows[i].y, w: rows[i].w * colW[2], h: rows[i].h }, {
      fontSize: T.typeScale.body,
      bold: true,
      color: T.colors.accent,
      valign: "middle",
    });
  });
}

function renderKpiBanner(pptx: PptxGenJS, slide: PptxGenJS.Slide, s: S<"kpi-banner">) {
  const tiles = splitH(kpiGeo.kpiRow, s.kpis.length, 1.5);
  const TREND = { up: "▲", down: "▼", flat: "—" } as const;
  s.kpis.forEach((k, i) => {
    rect(slide, pptx, tiles[i], { fill: T.colors.bgSubtle, rounded: true });
    const runs: PptxGenJS.TextProps[] = [
      {
        text: k.value,
        options: { fontSize: T.typeScale.kpi, bold: true, color: hex(T.colors.accent) },
      },
      ...(k.trend
        ? [
            {
              text: ` ${TREND[k.trend]}`,
              options: {
                fontSize: 14,
                color: hex(k.trend === "down" ? T.colors.negative : T.colors.positive),
              },
            },
          ]
        : []),
      {
        text: `\n${k.label}`,
        options: { fontSize: T.typeScale.caption + 1, color: hex(T.colors.inkSecondary) },
      },
    ];
    text(slide, runs, inset(tiles[i], 1.4, 1.4), { valign: "middle" });
  });
  if (s.narrative) {
    line(
      slide,
      pptx,
      { x: kpiGeo.narrative.x, y: kpiGeo.narrative.y },
      { x: kpiGeo.narrative.x, y: kpiGeo.narrative.y + kpiGeo.narrative.h },
      { color: T.colors.accent, width: 3 },
    );
    text(slide, s.narrative, inset({ ...kpiGeo.narrative, x: kpiGeo.narrative.x + 1.5, w: kpiGeo.narrative.w - 1.5 }, 0, 0), {
      fontSize: T.typeScale.body + 1,
      bold: true,
      color: T.colors.primary,
      valign: "middle",
    });
  }
}

/* ---- 主入口 ---- */

export async function exportDeck(deck: Deck): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: "WIDE", width: T.page.wIn, height: T.page.hIn });
  pptx.layout = "WIDE";
  pptx.title = deck.meta.title;
  pptx.author = deck.meta.author ?? "AIXPPT";

  deck.slides.forEach((s, i) => {
    const slide = pptx.addSlide();
    const pageNum = i + 1;
    switch (s.layout) {
      case "cover":
        renderCover(pptx, slide, s);
        return;
      case "section-divider":
        renderSectionDivider(pptx, slide, s);
        return;
      default:
        break;
    }
    titledFrame(pptx, slide, s, pageNum);
    switch (s.layout) {
      case "executive-summary":
        renderExecutiveSummary(pptx, slide, s);
        break;
      case "agenda":
        renderAgenda(pptx, slide, s);
        break;
      case "insight-evidence":
        renderInsightEvidence(pptx, slide, s);
        break;
      case "two-column-compare":
        renderTwoColumnCompare(pptx, slide, s);
        break;
      case "matrix-2x2":
        renderMatrix2x2(pptx, slide, s);
        break;
      case "timeline":
        renderTimeline(pptx, slide, s);
        break;
      case "chart":
        renderChart(pptx, slide, s);
        break;
      case "table":
        renderTable(pptx, slide, s);
        break;
      case "quote":
        renderQuote(pptx, slide, s);
        break;
      case "recommendations":
        renderRecommendations(pptx, slide, s);
        break;
      case "kpi-banner":
        renderKpiBanner(pptx, slide, s);
        break;
    }
  });

  return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
}
