"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { EdgePoint } from "@/shared/api/types";
import { formatDay, formatNumber } from "@/shared/lib/dates";

const WIDTH = 400;
const HEIGHT = 150;

interface EdgeChartProps {
  kind: "live" | "simulated";
  points: readonly EdgePoint[];
  proof: number;
}

/** Evidence against blind luck, draw by draw, below the line where it would become proof. */
export function EdgeChart({ kind, points, proof }: EdgeChartProps) {
  const t = useTranslations("lab");
  const locale = useLocale();
  const last = points.length - 1;
  const [selected, setSelected] = useState(last);
  const point = points[selected];
  if (!point) {
    return (
      <div>
        <p className="font-semibold">{t("edgeKind", { kind })}</p>
        <p className="text-soft">{t("edgeWaiting")}</p>
      </div>
    );
  }

  const values = points.map(({ bits }) => bits);
  const top = Math.max(proof, ...values) * 1.1;
  const bottom = Math.min(-proof / 2, ...values) * 1.1;
  const x = (index: number) => (index / Math.max(last, 1)) * WIDTH;
  const y = (bits: number) => ((top - bits) / (top - bottom)) * HEIGHT;
  const path = values.map((bits, index) => `${x(index).toFixed(1)} ${y(bits).toFixed(1)}`);

  return (
    <figure>
      <figcaption>
        <span className="font-semibold">{t("edgeKind", { kind })}</span>
        <span className="block tabular-nums">
          <span className="text-2xl font-semibold">
            {t("edgeBits", {
              bits: formatNumber(point.bits, locale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
                signDisplay: "exceptZero",
              }),
            })}
          </span>{" "}
          <span className="text-sm text-soft">
            {t("edgeAfter", { count: selected + 1, date: formatDay(point.held_on, locale) })}
          </span>
        </span>
        <span className="block text-sm text-soft">
          {t("edgeVerdict", { proven: Math.max(...values) >= proof ? "yes" : "no" })}
        </span>
      </figcaption>
      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          aria-hidden
          className="w-full touch-pan-y overflow-visible"
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const share = (event.clientX - box.left) / box.width;
            setSelected(Math.max(0, Math.min(last, Math.round(share * last))));
          }}
          onPointerLeave={() => setSelected(last)}
        >
          <path d={`M0 ${y(0)}H${WIDTH}`} className="stroke-engraving" strokeWidth={1} />
          <path
            d={`M0 ${y(proof)}H${WIDTH}`}
            className="stroke-soft"
            strokeWidth={1.5}
            strokeDasharray="5 5"
          />
          {path.length > 1 && (
            <path
              d={`M${path.join("L")}`}
              className="fill-none stroke-day"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          )}
          <circle
            cx={x(selected)}
            cy={y(point.bits)}
            r={5}
            className="fill-day stroke-paper"
            strokeWidth={2}
          />
        </svg>
        <Mark at={y(proof) / HEIGHT}>{t("edgeProof")}</Mark>
        {/* The score starts at zero, so there is room below the line on this side. */}
        <Mark at={y(0) / HEIGHT}>{t("edgeLuck")}: 0</Mark>
      </div>
    </figure>
  );
}

function Mark({ at, children }: { at: number; children: React.ReactNode }) {
  return (
    <span
      className="pointer-events-none absolute left-0 mt-1 text-xs text-soft"
      style={{ top: `${at * 100}%` }}
    >
      {children}
    </span>
  );
}
