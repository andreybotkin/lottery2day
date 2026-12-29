import { useLocale, useTranslations } from "next-intl";
import { TARGETS, type Draw } from "@/shared/api/types";
import { formatDay } from "@/shared/lib/dates";
import { Verification } from "./Verification";

export function DrawTable({ draws }: { draws: readonly Draw[] }) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-3xl text-left tabular-nums">
        <thead className="text-sm text-soft">
          <tr>
            <th className="py-2 pr-4 font-semibold">{t("draws.date")}</th>
            {TARGETS.map((prize) => (
              <th key={prize} className="py-2 pr-4 font-semibold">
                {t(`prizes.${prize}`)}
              </th>
            ))}
            <th className="py-2 font-semibold">{t("draws.status")}</th>
          </tr>
        </thead>
        <tbody>
          {draws.map((draw) => (
            <tr key={draw.held_on} className="border-t border-rule">
              <th scope="row" className="py-2.5 pr-4 font-normal whitespace-nowrap">
                {formatDay(draw.held_on, locale, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </th>
              {TARGETS.map((prize) => (
                <td
                  key={prize}
                  className={`py-2.5 pr-4 ${prize === "first" ? "font-semibold" : ""}`}
                >
                  {draw.prizes[prize]?.join(", ") ?? "–"}
                </td>
              ))}
              <td className="py-2.5 text-sm text-soft">
                <Verification draw={draw} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
