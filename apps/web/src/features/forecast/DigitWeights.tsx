import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/shared/lib/dates";

interface DigitWeightsProps {
  position: number;
  /** Shares of one, as the engine publishes them. Shown out of a hundred. */
  weights: readonly number[];
}

/**
 * How much weight a model puts on each digit. The numbers carry no percent sign, because they are
 * opinions of a model and not chances: in the draw every digit has the same chance.
 */
export function DigitWeights({ position, weights }: DigitWeightsProps) {
  const t = useTranslations("forecast");
  const locale = useLocale();
  const top = Math.max(...weights);
  return (
    <figure>
      <figcaption className="text-sm text-soft">{t("digitWeight", { position })}</figcaption>
      <ol className="mt-3 grid grid-cols-10 gap-1 sm:gap-2">
        {weights.map((weight, digit) => (
          <li key={digit} className="flex flex-col items-center gap-1 text-center">
            <span className="flex h-16 w-full items-end justify-center">
              <span
                className={`w-full max-w-7 rounded-t ${weight === top ? "bg-day" : "bg-engraving"}`}
                style={{ height: `${(weight / top) * 100}%` }}
              />
            </span>
            <span className="numerals text-lg">{digit}</span>
            <span className="text-[0.65rem] text-soft tabular-nums sm:text-xs">
              {formatNumber(weight * 100, locale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
