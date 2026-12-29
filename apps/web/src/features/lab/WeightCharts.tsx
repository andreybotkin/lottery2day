"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { Model, ModelBoard } from "@/shared/api/types";
import { formatDay, formatNumber } from "@/shared/lib/dates";

const WIDTH = 240;
const HEIGHT = 80;

/** One small chart per model, all on the same scale and sharing one crosshair. */
export function WeightCharts({ weights }: { weights: ModelBoard["weights"] }) {
  const t = useTranslations();
  const locale = useLocale();
  const last = weights.length - 1;
  const [selected, setSelected] = useState(last);
  const point = weights[selected];
  if (!point) return null;

  const models = Object.keys(point.weights).sort(
    (a, b) => (weights[last]?.weights[b] ?? 0) - (weights[last]?.weights[a] ?? 0),
  );
  const top = Math.max(...weights.flatMap((entry) => Object.values(entry.weights)));
  const x = (index: number) => (index / Math.max(last, 1)) * WIDTH;
  const y = (value: number) => HEIGHT - (value / top) * HEIGHT;

  return (
    <div>
      <p aria-live="off" className="mb-4 font-semibold tabular-nums">
        {formatDay(point.target_date, locale)}
      </p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4 lg:gap-x-8">
        {models.map((model) => {
          const path = weights
            .map(
              (entry, index) => `${x(index).toFixed(1)} ${y(entry.weights[model] ?? 0).toFixed(1)}`,
            )
            .join("L");
          return (
            <li key={model}>
              <p className="flex items-end justify-between gap-2 text-sm max-lg:min-h-10 max-lg:leading-tight">
                <span>{t(`models.${model as Model}.name`)}</span>
                <span className="font-semibold tabular-nums">
                  {formatNumber(point.weights[model] ?? 0, locale, {
                    style: "percent",
                    maximumFractionDigits: 0,
                  })}
                </span>
              </p>
              <svg
                viewBox={`0 -2 ${WIDTH} ${HEIGHT + 4}`}
                aria-hidden
                className="mt-1 w-full touch-pan-y border-b border-engraving"
                onPointerMove={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  const share = (event.clientX - box.left) / box.width;
                  setSelected(Math.max(0, Math.min(last, Math.round(share * last))));
                }}
                onPointerLeave={() => setSelected(last)}
              >
                <path
                  d={`M${path}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`}
                  className="fill-day opacity-15"
                />
                <path d={`M${path}`} className="fill-none stroke-day" strokeWidth={2} />
                <line
                  x1={x(selected)}
                  x2={x(selected)}
                  y1={0}
                  y2={HEIGHT}
                  className="stroke-soft"
                  strokeWidth={1}
                />
              </svg>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
