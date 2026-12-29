import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/shared/lib/dates";

interface DigitOddsProps {
  position: number;
  probabilities: readonly number[];
}

/** Ten bars around the ten percent that pure chance gives every digit. */
export function DigitOdds({ position, probabilities }: DigitOddsProps) {
  const t = useTranslations("forecast");
  const locale = useLocale();
  const top = Math.max(...probabilities);
  return (
    <figure>
      <figcaption className="text-sm text-soft">{t("likelihood", { position })}</figcaption>
      <ol className="mt-3 grid grid-cols-10 gap-1 sm:gap-2">
        {probabilities.map((probability, digit) => (
          <li key={digit} className="flex flex-col items-center gap-1 text-center">
            <span className="flex h-16 w-full items-end justify-center">
              <span
                className={`w-full max-w-7 rounded-t ${probability === top ? "bg-day" : "bg-engraving"}`}
                style={{ height: `${(probability / top) * 100}%` }}
              />
            </span>
            <span className="numerals text-lg">{digit}</span>
            <span className="text-[0.65rem] text-soft tabular-nums sm:text-xs">
              {formatNumber(probability * 100, locale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              <span className="max-sm:sr-only">%</span>
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
