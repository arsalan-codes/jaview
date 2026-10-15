"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toPersianDigits } from "@/lib/format";

/**
 * Recharts wrappers with Persian-digit tooltips.
 *
 * Chart chrome (grid, ticks, tooltip) and the series palette
 * follow the active theme.
 */

const PALETTE = [
  "#2563eb",
  "#12314f",
  "#15803d",
  "#b45309",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#db2777",
];

/**
 * Dark surfaces: the deep-navy slot (primary-800) is invisible
 * on --surface dark, so swap it for primary-300.
 */
const PALETTE_DARK = PALETTE.map((hex, index) =>
  index === 1 ? "#7ba3c9" : hex,
);

/** Light / dark chrome colors for chart furniture. */
const CHART_CHROME = {
  light: {
    grid: "#e8edf3",
    tick: "#64748b",
    tooltipBg: "#ffffff",
    tooltipBorder: "#e8edf3",
    tooltipText: "#0f2a47",
    cursor: "rgba(37, 99, 235, 0.06)",
  },
  dark: {
    grid: "#243349",
    tick: "#94a3b8",
    tooltipBg: "#111a29",
    tooltipBorder: "#243349",
    tooltipText: "#e6edf5",
    cursor: "rgba(110, 168, 254, 0.12)",
  },
} as const;

/** Re-render charts when the `.dark` class flips on <html>. */
function useChartTheme(): boolean {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    const el = document.documentElement;
    const read = () => setDark(el.classList.contains("dark"));
    read();
    const observer = new MutationObserver(read);
    observer.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

function useChartChrome() {
  const dark = useChartTheme();
  return dark ? CHART_CHROME.dark : CHART_CHROME.light;
}

/** Series colors for the active theme (see PALETTE_DARK). */
function useChartPalette() {
  const dark = useChartTheme();
  return dark ? PALETTE_DARK : PALETTE;
}

type ChartChrome = (typeof CHART_CHROME)[keyof typeof CHART_CHROME];

function tooltipStyle(chrome: ChartChrome) {
  return {
    borderRadius: 12,
    border: `1px solid ${chrome.tooltipBorder}`,
    background: chrome.tooltipBg,
    color: chrome.tooltipText,
    fontFamily: "Vazirmatn, sans-serif",
    direction: "rtl" as const,
    fontSize: 12,
  };
}

function persianTooltipFormatter(value: unknown): string {
  if (typeof value === "number") return toPersianDigits(value);
  return String(value ?? "—");
}

export function TrendChart({
  data,
  dataKey = "count",
  labelKey = "date",
  color = "#2563eb",
  height = 280,
}: {
  data: Array<Record<string, string | number>>;
  dataKey?: string;
  labelKey?: string;
  color?: string;
  height?: number;
}) {
  const chrome = useChartChrome();
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={chrome.grid} />
          <XAxis
            dataKey={labelKey}
            tick={{ fontSize: 11, fill: chrome.tick }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: string) => toPersianDigits(String(value).slice(5))}
          />
          <YAxis
            tick={{ fontSize: 11, fill: chrome.tick }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => toPersianDigits(value)}
          />
          <Tooltip
            formatter={(value: unknown) => [
              persianTooltipFormatter(value),
              "تعداد",
            ]}
            labelFormatter={(label: unknown) => `تاریخ: ${label}`}
            contentStyle={tooltipStyle(chrome)}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2.5}
            fill="url(#trendFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ColumnChart({
  data,
  dataKey = "count",
  labelKey = "name",
  height = 280,
}: {
  data: Array<Record<string, string | number>>;
  dataKey?: string;
  labelKey?: string;
  height?: number;
}) {
  const chrome = useChartChrome();
  const palette = useChartPalette();
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={chrome.grid} />
          <XAxis
            dataKey={labelKey}
            tick={{ fontSize: 11, fill: chrome.tick }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 11, fill: chrome.tick }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => toPersianDigits(value)}
          />
          <Tooltip
            formatter={(value: unknown) => [
              persianTooltipFormatter(value),
              "تعداد",
            ]}
            cursor={{ fill: chrome.cursor }}
            contentStyle={tooltipStyle(chrome)}
          />
          <Bar dataKey={dataKey} radius={[6, 6, 0, 0]}>
            {data.map((_, index) => (
              <Cell
                key={index}
                fill={palette[index % palette.length]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DonutChart({
  data,
  nameKey = "name",
  valueKey = "value",
  height = 240,
}: {
  data: Array<Record<string, string | number>>;
  nameKey?: string;
  valueKey?: string;
  height?: number;
}) {
  const chrome = useChartChrome();
  const palette = useChartPalette();
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey={valueKey}
            nameKey={nameKey}
            innerRadius="55%"
            outerRadius="80%"
            paddingAngle={3}
            strokeWidth={0}
          >
            {data.map((_, index) => (
              <Cell
                key={index}
                fill={palette[index % palette.length]}
              />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: unknown) => [
              persianTooltipFormatter(value),
              "تعداد",
            ]}
            contentStyle={tooltipStyle(chrome)}
          />
        </PieChart>
      </ResponsiveContainer>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
        {data.map((item, index) => (
          <li
            key={String(item[nameKey])}
            className="flex items-center gap-1.5 text-[11px] text-muted"
          >
            <span
              className="size-2.5 rounded-full"
              style={{
                backgroundColor: palette[index % palette.length],
              }}
              aria-hidden="true"
            />
            {String(item[nameKey])}
          </li>
        ))}
      </ul>
    </div>
  );
}
