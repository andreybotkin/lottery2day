import { useLocale, useTranslations } from "next-intl";
import type { Model, ModelBoard } from "@/shared/api/types";
import { formatNumber } from "@/shared/lib/dates";

export function BoardTable({ board }: { board: ModelBoard }) {
  const t = useTranslations();
  const locale = useLocale();
  const oneDecimal = { maximumFractionDigits: 1 };
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-xl text-left tabular-nums">
        <thead className="text-sm text-soft">
          <tr>
            <th className="py-2 pr-4 font-semibold">{t("lab.model")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("lab.hits")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("lab.expected")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("lab.close")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("lab.live")}</th>
            <th className="py-2 text-right font-semibold">{t("lab.weight")}</th>
          </tr>
        </thead>
        <tbody>
          {board.models.map(({ model, weight, simulated, live }) => (
            <tr key={model} className="border-t border-rule align-top">
              <th scope="row" className="max-w-sm py-3 pr-4 font-normal">
                <span className="font-semibold">{t(`models.${model as Model}.name`)}</span>
                <span className="block text-sm text-soft">
                  {t(`models.${model as Model}.idea`)}
                </span>
              </th>
              <td className="py-3 pr-4 text-right font-semibold">
                {formatNumber(simulated.hits, locale)}
              </td>
              <td className="py-3 pr-4 text-right">
                {formatNumber(simulated.expected_hits, locale, oneDecimal)}
              </td>
              <td className="py-3 pr-4 text-right">{formatNumber(simulated.close, locale)}</td>
              <td className="py-3 pr-4 text-right">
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
