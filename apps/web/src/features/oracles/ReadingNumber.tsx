import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import type messages from "../../../messages/en.json";
import type { OracleKind, Reading, Step } from "./domain/reading";
import type { CardSlug } from "./TarotCards";

type Messages = typeof messages;
type StepName = keyof Messages["steps"];
type DreamName = keyof Messages["dreams"];
type Weekday = keyof Messages["weekdays"];

/** The signs come into the number one after another. */
export const SIGN_EVERY_MS = 200;

const isForecast = ({ symbol }: Step) => symbol === "forecast";

/** The number and, line by line, where each of its digits comes from. */
export function ReadingNumber({ reading }: { reading: Reading }) {
  const { kind, steps, number } = reading;
  const startOf = (index: number) =>
    steps.slice(0, index).reduce((sum, { digits }) => sum + digits.length, 0);
  const delay = (index: number): CSSProperties => ({
    animationDelay: `${SIGN_EVERY_MS * index}ms`,
  });
  return (
    <div key={number}>
      <p className="flex gap-[0.12em] numerals text-6xl lg:text-5xl">
        <span className="sr-only">{number}</span>
        {steps.flatMap((step, index) =>
          [...step.digits].map((digit, place) => (
            <span
              key={`${index}-${place}`}
              aria-hidden
              className={`roll inline-block ${isForecast(step) ? "text-soft" : "text-day"}`}
              style={delay(index)}
            >
              {digit}
            </span>
          )),
        )}
      </p>
      {/* The dice lie right next to their digits, so they need no list. */}
      {kind !== "dice" && (
        <ol className="mt-3 divide-y divide-rule">
          {steps.map((step, index) => (
            <li
              key={index}
              className="roll flex items-center justify-between gap-4 py-2"
              style={delay(index)}
            >
              <span>
                <Origin kind={kind} step={step} />
              </span>
              <Places step={step} start={startOf(index)} total={number.length} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** The digits of one step at their places in the number. Dots stand for all others. */
function Places({ step, start, total }: { step: Step; start: number; total: number }) {
  return (
    <span className="flex shrink-0 numerals text-2xl">
      <span className="sr-only">{step.digits}</span>
      {Array.from({ length: total }, (_, place) => {
        const digit = step.digits[place - start];
        const color = isForecast(step) ? "text-soft" : "text-day";
        return (
          <span
            key={place}
            aria-hidden
            className={`w-[0.72em] text-center ${digit ? color : "text-engraving"}`}
          >
            {digit ?? "·"}
          </span>
        );
      })}
    </span>
  );
}

function Origin({ kind, step: { symbol, detail } }: { kind: OracleKind; step: Step }) {
  const t = useTranslations();
  if (symbol === "forecast") return t("steps.forecast");
  switch (kind) {
    case "tarot":
      return detail === "reversed"
        ? `${t(`tarot.${symbol as CardSlug}`)}, ${t("steps.reversed")}`
        : t(`tarot.${symbol as CardSlug}`);
    case "dream":
      return t(`dreams.${symbol as DreamName}`);
    case "siam_si":
      return `${t("steps.stick")} ${detail}`;
    default: {
      const name = t(`steps.${symbol as StepName}`);
      return detail ? `${name}, ${t(`weekdays.${detail as Weekday}`)}` : name;
    }
  }
}
