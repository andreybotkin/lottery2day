import { useLocale, useTranslations } from "next-intl";
import type { Skill, TrainingLog } from "@/shared/api/types";
import { formatDay, formatNumber } from "@/shared/lib/dates";

const SHOWN = 8;

export function Training({ log }: { log: TrainingLog }) {
  const t = useTranslations("lab");
  const locale = useLocale();
  return (
    <>
      <p className="mt-4 font-semibold">{t("runs", { count: log.total })}</p>
      <div>
        <table className="mt-2 w-full text-left tabular-nums max-lg:text-sm">
          <thead className="text-sm text-soft">
            <tr>
              <th className="py-2 pr-4 font-semibold">{t("finished")}</th>
              <th className="py-2 pr-4 font-semibold">{t("verdict")}</th>
              <th className="hidden py-2 pr-4 text-right font-semibold lg:table-cell">
                {t("exam")}
              </th>
              <th className="py-2 text-right font-semibold">{t("advantage")}</th>
            </tr>
          </thead>
          <tbody>
            {log.recent.slice(0, SHOWN).map((run) => (
              <tr key={run.finished_at} className="border-t border-rule">
                <td className="py-2.5 pr-4">{formatDay(run.finished_at.slice(0, 10), locale)}</td>
                <td className="py-2.5 pr-4 font-semibold">{t(`verdicts.${run.verdict}`)}</td>
                <td className="hidden py-2.5 pr-4 text-right lg:table-cell">
                  <Gain skill={run.against_champion} />
                </td>
                <td className="py-2.5 text-right">
                  <Gain skill={run.against_chance} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Gain({ skill }: { skill: Skill }) {
  const locale = useLocale();
  const digits = { minimumFractionDigits: 4, maximumFractionDigits: 4 };
  return (
    <>
      {formatNumber(skill.advantage, locale, { ...digits, signDisplay: "exceptZero" })} ±{" "}
      {formatNumber(skill.standard_error, locale, digits)}
    </>
  );
}
