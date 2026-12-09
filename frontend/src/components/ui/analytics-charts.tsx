"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
  color?: string;
}

interface BarChartProps {
  data: BarDatum[];
  valueFormatter?: (value: number) => string;
  barClassName?: string;
  className?: string;
  emptyLabel?: string;
}

/**
 * Bar chart horizontal ringan berbasis div — tanpa dependensi chart eksternal.
 */
export function BarChart({
  data,
  valueFormatter = (value) => value.toLocaleString("id-ID"),
  barClassName = "bg-emerald-500",
  className,
  emptyLabel = "Belum ada data.",
}: BarChartProps) {
  if (data.length === 0) {
    return <p className="text-sm text-gray-500">{emptyLabel}</p>;
  }

  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <div className={cn("space-y-3", className)}>
      {data.map((item, index) => {
        const width = Math.max((item.value / max) * 100, item.value > 0 ? 4 : 0);
        return (
          <div key={`${item.label}-${index}`}>
            <div className="mb-1 flex items-center justify-between gap-3 text-xs">
              <span
                className="truncate font-medium text-gray-700"
                title={item.label}
              >
                {item.label}
              </span>
              <span className="shrink-0 tabular-nums text-gray-500">
                {valueFormatter(item.value)}
                {item.sublabel ? ` · ${item.sublabel}` : ""}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  item.color || barClassName,
                )}
                style={{ width: `${width}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  hint?: string;
  color?: string;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  color = "bg-emerald-50 text-emerald-600",
}: StatCardProps) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5">
      <div className={cn("mb-3 inline-flex rounded-2xl p-2.5", color)}>
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-gray-400">{hint}</p> : null}
    </div>
  );
}
