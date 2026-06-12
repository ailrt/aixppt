import type { z } from "zod";
import {
  mckinseyTheme as T,
  cover as coverGeo,
  sectionDivider as sdGeo,
  quotePage as qGeo,
  kpiBanner as kpiGeo,
  titledPage,
  rectToCss,
  type CoverSlideSchema,
  type AgendaSlideSchema,
  type SectionDividerSlideSchema,
  type QuoteSlideSchema,
  type KpiBannerSlideSchema,
} from "@aixppt/shared";
import { pt } from "../SlideCanvas";

type Cover = z.infer<typeof CoverSlideSchema>;
type Agenda = z.infer<typeof AgendaSlideSchema>;
type SectionDivider = z.infer<typeof SectionDividerSlideSchema>;
type Quote = z.infer<typeof QuoteSlideSchema>;
type KpiBanner = z.infer<typeof KpiBannerSlideSchema>;

export function CoverLayout({ slide }: { slide: Cover }) {
  return (
    <div
      className="absolute inset-0"
      style={{ background: T.colors.primary, color: T.colors.inkInverse }}
    >
      <div
        style={{ ...rectToCss(coverGeo.accentBar), background: T.colors.accent }}
      />
      <div
        className="font-heading"
        style={{
          ...rectToCss(coverGeo.title),
          fontSize: pt(T.typeScale.coverTitle),
          fontWeight: 700,
          lineHeight: 1.2,
        }}
      >
        {slide.actionTitle}
      </div>
      {slide.subtitle && (
        <div
          style={{
            ...rectToCss(coverGeo.subtitle),
            fontSize: pt(T.typeScale.blockTitle + 2),
            color: T.colors.accentLight,
          }}
        >
          {slide.subtitle}
        </div>
      )}
      <div
        style={{
          ...rectToCss(coverGeo.metaLine),
          fontSize: pt(T.typeScale.body),
          color: "#9FB3C8",
        }}
      >
        {[slide.client, slide.presenter, slide.date]
          .filter(Boolean)
          .join("  ·  ")}
      </div>
    </div>
  );
}

export function SectionDividerLayout({ slide }: { slide: SectionDivider }) {
  return (
    <div
      className="absolute inset-0"
      style={{ background: T.colors.bgSubtle, color: T.colors.primary }}
    >
      <div
        className="font-heading"
        style={{
          ...rectToCss(sdGeo.number),
          fontSize: pt(72),
          fontWeight: 700,
          color: T.colors.accent,
          opacity: 0.9,
        }}
      >
        {slide.sectionNumber}
      </div>
      <div
        className="font-heading"
        style={{
          ...rectToCss(sdGeo.title),
          fontSize: pt(T.typeScale.sectionTitle),
          fontWeight: 700,
        }}
      >
        {slide.sectionTitle}
      </div>
      <div
        style={{
          position: "absolute",
          left: "8%",
          top: "66%",
          width: "12%",
          borderTop: `3px solid ${T.colors.accent}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: "8%",
          top: "70%",
          width: "60%",
          fontSize: pt(T.typeScale.body),
          color: T.colors.inkSecondary,
        }}
      >
        {slide.actionTitle}
      </div>
    </div>
  );
}

export function AgendaLayout({ slide }: { slide: Agenda }) {
  const body = rectToCss(titledPage.body);
  return (
    <div style={body}>
      <div className="flex h-full flex-col justify-center gap-2 pr-[30%]">
        {slide.items.map((item, i) => {
          const active = slide.activeIndex === i;
          return (
            <div
              key={i}
              className="flex items-center gap-4 rounded px-4 py-3"
              style={{
                background: active ? T.colors.primary : T.colors.bgSubtle,
                color: active ? T.colors.inkInverse : T.colors.ink,
              }}
            >
              <span
                className="font-heading"
                style={{
                  fontSize: pt(T.typeScale.blockTitle + 4),
                  fontWeight: 700,
                  color: active ? T.colors.accentLight : T.colors.accent,
                  width: pt(28),
                }}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span style={{ fontSize: pt(T.typeScale.body + 2) }}>{item}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function QuoteLayout({ slide }: { slide: Quote }) {
  return (
    <>
      <div
        className="font-heading"
        style={{
          ...rectToCss(qGeo.mark),
          fontSize: pt(96),
          color: T.colors.accentLight,
          lineHeight: 1,
        }}
      >
        “
      </div>
      <div
        className="font-heading"
        style={{
          ...rectToCss(qGeo.quote),
          fontSize: pt(T.typeScale.quote),
          fontWeight: 600,
          lineHeight: 1.5,
          color: T.colors.primary,
        }}
      >
        {slide.quote}
      </div>
      <div
        style={{
          ...rectToCss(qGeo.attribution),
          fontSize: pt(T.typeScale.body),
          fontWeight: 600,
          color: T.colors.accent,
        }}
      >
        —— {slide.attribution}
      </div>
      {slide.context && (
        <div
          style={{
            ...rectToCss(qGeo.context),
            fontSize: pt(T.typeScale.caption + 1),
            color: T.colors.inkSecondary,
          }}
        >
          {slide.context}
        </div>
      )}
    </>
  );
}

export function KpiBannerLayout({ slide }: { slide: KpiBanner }) {
  const TREND = { up: "▲", down: "▼", flat: "—" } as const;
  return (
    <>
      <div style={rectToCss(kpiGeo.kpiRow)}>
        <div className="flex h-full items-stretch gap-3">
          {slide.kpis.map((k, i) => (
            <div
              key={i}
              className="flex flex-1 flex-col justify-center rounded px-4"
              style={{ background: T.colors.bgSubtle }}
            >
              <div
                className="font-heading"
                style={{
                  fontSize: pt(T.typeScale.kpi),
                  fontWeight: 700,
                  color: T.colors.accent,
                  lineHeight: 1.1,
                }}
              >
                {k.value}
                {k.trend && (
                  <span
                    style={{
                      fontSize: pt(14),
                      marginLeft: 6,
                      color:
                        k.trend === "down" ? T.colors.negative : T.colors.positive,
                    }}
                  >
                    {TREND[k.trend]}
                  </span>
                )}
              </div>
              <div
                style={{
                  fontSize: pt(T.typeScale.caption + 1),
                  color: T.colors.inkSecondary,
                  marginTop: pt(4),
                }}
              >
                {k.label}
              </div>
            </div>
          ))}
        </div>
      </div>
      {slide.narrative && (
        <div
          style={{
            ...rectToCss(kpiGeo.narrative),
            fontSize: pt(T.typeScale.body + 1),
            fontWeight: 600,
            color: T.colors.primary,
            borderLeft: `4px solid ${T.colors.accent}`,
            paddingLeft: pt(10),
          }}
        >
          {slide.narrative}
        </div>
      )}
    </>
  );
}
