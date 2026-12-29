import { useLocale, useTranslations } from "next-intl";
import type { Lottery } from "@/shared/api/types";
import { formatNumber } from "@/shared/lib/dates";

/** Every lottery with its odds. Bars are logarithmic: the odds differ a hundredfold. */
export function LotteryList({ lotteries }: { lotteries: readonly Lottery[] }) {
  const t = useTranslations("world");
  const locale = useLocale();
  const countries = new Intl.DisplayNames(locale, { type: "region" });
  const top = Math.log10(Math.max(...lotteries.map((lottery) => lottery.jackpot_odds)));
  return (
    <ul className="divide-y divide-rule">
      {lotteries.map((lottery) => (
        <li
          key={lottery.slug}
          className="grid items-center gap-x-6 gap-y-1 py-4 md:grid-cols-[2fr_1fr_2fr_9rem]"
        >
          <div>
            <h3 className="text-xl">{lottery.name}</h3>
            <p className="text-sm text-soft">
              {lottery.countries.map((code) => countries.of(code)).join(", ")}
            </p>
          </div>
          <p className="tabular-nums">{lottery.format}</p>
          <div>
            <p className="text-sm tabular-nums">
              {t("odds", { odds: formatNumber(lottery.jackpot_odds, locale) })}
            </p>
            <div
              className="mt-1 h-1.5 rounded-r bg-day"
              style={{ width: `${(Math.log10(lottery.jackpot_odds) / top) * 100}%` }}
            />
          </div>
          <p
            className={`text-sm font-semibold md:text-right ${lottery.status === "live" ? "" : "text-soft"}`}
          >
            {t(lottery.status)}
          </p>
        </li>
      ))}
    </ul>
  );
}
