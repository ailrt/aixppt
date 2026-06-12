import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartSpec } from "@aixppt/shared";
import { mckinseyTheme as T } from "@aixppt/shared";

/**
 * ChartSpec → Recharts 预览。
 * 配色/强调逻辑与 PPTX 导出器保持同一套规则（theme.chartPalette + highlight 单点强调）。
 */
export function PreviewChart({ spec }: { spec: ChartSpec }) {
  const palette = T.colors.chartPalette;

  if (spec.chartType === "pie" || spec.chartType === "doughnut") {
    const data = spec.categories.map((c, i) => ({
      name: c,
      value: spec.series[0]?.values[i] ?? 0,
    }));
    return (
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={spec.chartType === "doughnut" ? "55%" : 0}
            label={(e) => `${e.name} ${e.value}${spec.unit ?? ""}`}
            fontSize={11}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={palette[i % palette.length]} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    );
  }

  /* waterfall：透明底座 + 增量柱（与导出器同算法） */
  if (spec.chartType === "waterfall") {
    const vals = spec.series[0]?.values ?? [];
    let cum = 0;
    const data = spec.categories.map((c, i) => {
      const v = vals[i] ?? 0;
      const base = v >= 0 ? cum : cum + v;
      cum += v;
      return { name: c, base, delta: Math.abs(v), pos: v >= 0 };
    });
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke={T.colors.line} vertical={false} />
          <XAxis dataKey="name" fontSize={11} />
          <YAxis fontSize={11} unit={spec.unit} />
          <Bar dataKey="base" stackId="w" fill="transparent" />
          <Bar dataKey="delta" stackId="w">
            {data.map((d, i) => (
              <Cell
                key={i}
                fill={d.pos ? T.colors.accent : T.colors.negative}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    );
  }

  const data = spec.categories.map((c, i) => {
    const row: Record<string, string | number> = { name: c };
    for (const s of spec.series) row[s.name] = s.values[i] ?? 0;
    return row;
  });

  if (spec.chartType === "line") {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke={T.colors.line} vertical={false} />
          <XAxis dataKey="name" fontSize={11} />
          <YAxis fontSize={11} unit={spec.unit} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {spec.series.map((s, i) => (
            <Line
              key={s.name}
              dataKey={s.name}
              stroke={palette[i % palette.length]}
              strokeWidth={2.5}
              dot={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (spec.chartType === "area") {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <CartesianGrid stroke={T.colors.line} vertical={false} />
          <XAxis dataKey="name" fontSize={11} />
          <YAxis fontSize={11} unit={spec.unit} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {spec.series.map((s, i) => (
            <Area
              key={s.name}
              dataKey={s.name}
              stroke={palette[i % palette.length]}
              fill={palette[i % palette.length]}
              fillOpacity={0.25}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  /* column / bar / stacked-column */
  const horizontal = spec.chartType === "bar";
  const stacked = spec.chartType === "stacked-column";
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"}>
        <CartesianGrid
          stroke={T.colors.line}
          vertical={horizontal}
          horizontal={!horizontal}
        />
        {horizontal ? (
          <>
            <XAxis type="number" fontSize={11} unit={spec.unit} />
            <YAxis type="category" dataKey="name" fontSize={11} width={80} />
          </>
        ) : (
          <>
            <XAxis dataKey="name" fontSize={11} />
            <YAxis fontSize={11} unit={spec.unit} />
          </>
        )}
        {spec.series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
        {spec.series.map((s, si) => (
          <Bar
            key={s.name}
            dataKey={s.name}
            stackId={stacked ? "a" : undefined}
            fill={palette[si % palette.length]}
          >
            {spec.highlight &&
              data.map((_, ci) => (
                <Cell
                  key={ci}
                  fill={
                    spec.highlight!.seriesIndex === si
                      ? spec.highlight!.categoryIndex === ci
                        ? T.colors.accent
                        : spec.series.length === 1
                          ? T.colors.chartMuted
                          : palette[si % palette.length]
                      : palette[si % palette.length]
                  }
                />
              ))}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
