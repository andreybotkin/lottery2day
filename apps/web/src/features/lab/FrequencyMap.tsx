import { useTranslations } from "next-intl";
import type { Target } from "@/shared/api/types";

/** How often each digit was drawn in each position. One hue, darker for more. */
export function FrequencyMap({ target, counts }: { target: Target; counts: number[][] }) {
  const t = useTranslations();
  const all = counts.flat();
  const low = Math.min(...all);
  const high = Math.max(...all);
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-xs tabular-nums lg:text-sm">
      <caption className="mb-2 text-left font-semibold">{t(`prizes.${target}`)}</caption>
      <thead className="text-soft">
        <tr>
          <th className="w-9 text-left font-normal lg:w-14">{t("lab.digit")}</th>
          {Array.from({ length: 10 }, (_, digit) => (
            <th key={digit} className="font-semibold">
              {digit}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {counts.map((row, position) => (
          <tr key={position}>
            <th scope="row" className="text-left font-normal text-soft">
              <span className="sr-only">{t("lab.position", { position: position + 1 })}</span>
              <span aria-hidden>{position + 1}</span>
            </th>
            {row.map((count, digit) => {
              const share = (count - low) / Math.max(high - low, 1);
              return (
                <td
                  key={digit}
                  className={`h-10 rounded ${share > 0.55 ? "text-on-day" : ""}`}
                  style={{
                    background: `color-mix(in oklab, var(--color-day) ${Math.round(6 + share * 94)}%, var(--color-paper))`,
                  }}
                >
                  {count}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
