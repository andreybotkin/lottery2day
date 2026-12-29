import { useLocale, useTranslations } from "next-intl";
import { TARGETS, type Draw } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { formatDay } from "@/shared/lib/dates";
import { Verification } from "./Verification";

export function DrawTable({ draws }: { draws: readonly Draw[] }) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <div className="mt-4">
      <table className="w-full text-left tabular-nums max-lg:text-sm">
        <thead className="align-bottom text-xs text-soft lg:text-sm">
          <tr>
            <th className="py-2 pr-2 font-semibold lg:pr-4">{t("draws.date")}</th>
            {TARGETS.map((prize) => (
              <th key={prize} className="py-2 pr-2 font-semibold lg:pr-4">
                {t(`prizes.${prize}`)}
              </th>
            ))}
            <th className="hidden py-2 font-semibold lg:table-cell">{t("draws.status")}</th>
          </tr>
        </thead>
        <tbody>
          {draws.map((draw) => (
            <tr key={draw.held_on} className="border-t border-rule">
              <th scope="row" className="py-2.5 pr-2 font-normal lg:pr-4">
                <Link
                  href={`/draws/${draw.held_on}`}
                  prefetch={false}
                  className="underline decoration-engraving underline-offset-4"
                >
                  {formatDay(draw.held_on, locale, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </Link>
              </th>
              {TARGETS.map((prize) => (
                <td
                  key={prize}
                  className={`py-2.5 pr-2 lg:pr-4 ${prize === "first" ? "font-semibold" : ""}`}
                >
                  {draw.prizes[prize]?.join(" ") ?? "–"}
                </td>
              ))}
              <td className="hidden py-2.5 text-sm text-soft lg:table-cell">
                <Verification draw={draw} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
