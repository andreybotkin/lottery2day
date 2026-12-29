import { useLocale, useTranslations } from "next-intl";
import type { Model, ModelBoard } from "@/shared/api/types";
import { formatNumber } from "@/shared/lib/dates";

export function BoardTable({ board }: { board: ModelBoard }) {
  const t = useTranslations();
  const locale = useLocale();
  const oneDecimal = { maximumFractionDigits: 1 };
  return (
    <div>
      <table className="w-full text-left tabular-nums">
        <thead className="align-bottom text-xs text-soft lg:text-sm">
          <tr>
            <th className="py-2 pr-4 font-semibold">{t("lab.model")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("lab.hits")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("lab.expected")}</th>
            <th className="hidden py-2 pr-4 text-right font-semibold lg:table-cell">
              {t("lab.close")}
            </th>
            <th className="hidden py-2 pr-4 text-right font-semibold lg:table-cell">
              {t("lab.live")}
            </th>
            <th className="py-2 text-right font-semibold">{t("lab.weight")}</th>
          </tr>
        </thead>
        <tbody>
          {board.models.map(({ model, weight, simulated, live }) => (
            <tr key={model} className="border-t border-rule align-top">
              <th scope="row" className="max-w-sm py-3 pr-4 font-normal">
                <span className="font-semibold">{t(`models.${model as Model}.name`)}</span>
                <span className="block text-xs text-soft lg:text-sm">
                  {t(`models.${model as Model}.idea`)}
                </span>
              </th>
              <td className="py-3 pr-4 text-right font-semibold">
                {formatNumber(simulated.hits, locale)}
              </td>
              <td className="py-3 pr-4 text-right">
                {formatNumber(simulated.expected_hits, locale, oneDecimal)}
              </td>
              <td className="hidden py-3 pr-4 text-right lg:table-cell">
                {formatNumber(simulated.close, locale)}
              </td>
              <td className="hidden py-3 pr-4 text-right lg:table-cell">
                {live.hits} / {live.draws}
              </td>
              <td className="py-3 text-right">
                {weight === null
                  ? "–"
                  : formatNumber(weight, locale, { style: "percent", ...oneDecimal })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
