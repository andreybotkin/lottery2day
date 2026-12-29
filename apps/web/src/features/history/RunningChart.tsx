import { useTranslations } from "next-intl";
import type { RunningPoint } from "./luck";

const WIDTH = 400;
const HEIGHT = 190;

interface RunningChartProps {
  points: readonly RunningPoint[];
  shown: number;
  selected: number;
  onSelect: (index: number) => void;
}

/** Hits so far against blind luck and its 95% band. */
export function RunningChart({ points, shown, selected, onSelect }: RunningChartProps) {
  const t = useTranslations();
  const last = points.at(-1);
  if (!last) return null;
  const top = Math.max(last.expected + last.spread, last.hits, 1) * 1.08;
  const x = (index: number) => (index / Math.max(points.length - 1, 1)) * WIDTH;
  const y = (value: number) => HEIGHT - (Math.max(value, 0) / top) * HEIGHT;
  const line = (value: (point: RunningPoint) => number, upTo = points.length) =>
    points
      .slice(0, upTo)
      .map((point, index) => `${x(index).toFixed(1)} ${y(value(point)).toFixed(1)}`);
  const upper = line((point) => point.expected + point.spread);
  const lower = line((point) => point.expected - point.spread).reverse();
  const current = points[selected];

  return (
    <figure>
      <figcaption>
        <span className="font-semibold">{t("history.running")}</span>
        <span className="block text-sm text-soft">{t("history.runningHelp")}</span>
      </figcaption>
      <svg
        viewBox={`0 -6 ${WIDTH} ${HEIGHT + 12}`}
        aria-hidden
        className="mt-3 w-full overflow-visible"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const share = (event.clientX - box.left) / box.width;
          const index = Math.round(share * (points.length - 1));
          onSelect(Math.max(0, Math.min(shown, index)));
        }}
      >
        <path d={`M${[...upper, ...lower].join("L")}Z`} className="fill-rule opacity-60" />
        <path
          d={`M${line((point) => point.expected).join("L")}`}
          className="fill-none stroke-soft"
          strokeWidth={1.5}
          strokeDasharray="5 5"
        />
        <path
          d={`M${line((point) => point.hits, shown + 1).join("L")}`}
          className="fill-none stroke-day"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        {current && (
          <circle
            cx={x(selected)}
            cy={y(current.hits)}
            r={5}
            className="fill-day stroke-paper"
            strokeWidth={2}
          />
        )}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <li className="flex items-center gap-2">
          <span className="h-0.5 w-6 bg-day" />
          {t("history.hit")}: {current?.hits ?? 0}
        </li>
        <li className="flex items-center gap-2">
          <span className="w-6 border-t-2 border-dashed border-soft" />
          {t("history.byLuck")}: {(current?.expected ?? 0).toFixed(1)}
        </li>
      </ul>
    </figure>
  );
}
