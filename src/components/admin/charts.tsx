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
 */

const PALETTE = [
  "#2563eb",
  "#12314f",
  "#16a34a",
  "#d97706",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#db2777",
];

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
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e9f0" />
          <XAxis
            dataKey={labelKey}
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: string) => String(value).slice(5)}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#64748b" }}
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
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #e5e9f0",
              fontFamily: "Vazirmatn, sans-serif",
              direction: "rtl",
              fontSize: 12,
            }}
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
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e9f0" />
          <XAxis
            dataKey={labelKey}
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => toPersianDigits(value)}
          />
          <Tooltip
            formatter={(value: unknown) => [
              persianTooltipFormatter(value),
              "تعداد",
            ]}
            cursor={{ fill: "rgba(37, 99, 235, 0.06)" }}
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #e5e9f0",
              fontFamily: "Vazirmatn, sans-serif",
              direction: "rtl",
              fontSize: 12,
            }}
          />
          <Bar dataKey={dataKey} radius={[6, 6, 0, 0]}>
            {data.map((_, index) => (
              <Cell
                key={index}
                fill={PALETTE[index % PALETTE.length]}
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
                fill={PALETTE[index % PALETTE.length]}
              />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: unknown) => [
              persianTooltipFormatter(value),
              "تعداد",
            ]}
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #e5e9f0",
              fontFamily: "Vazirmatn, sans-serif",
              direction: "rtl",
              fontSize: 12,
            }}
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
                backgroundColor: PALETTE[index % PALETTE.length],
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
