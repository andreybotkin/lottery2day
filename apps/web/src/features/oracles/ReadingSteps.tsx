import { useTranslations } from "next-intl";
import type { Reading } from "@/shared/api/types";
import type messages from "../../../messages/en.json";
import { Die } from "./Die";
import type { CardSlug } from "./TarotCards";

type Messages = typeof messages;
type StepName = keyof Messages["steps"];
type DreamName = keyof Messages["dreams"];
type Weekday = keyof Messages["weekdays"];

const FORTUNES = 4;

/** Explains how the signs became digits. */
export function ReadingSteps({ reading }: { reading: Reading }) {
  const t = useTranslations();
  if (reading.kind === "dice") {
    return (
      <ol className="grid grid-cols-3 gap-x-2 gap-y-5 lg:flex lg:gap-x-7">
        {reading.steps.map((step, index) => (
          <li key={index} className="text-center">
            <span className="flex justify-center gap-1.5">
              {step.detail.split(",").map((value, die) => (
                <Die key={die} value={Number(value)} order={index * 2 + die} />
              ))}
            </span>
            <span className="mt-3 block numerals text-2xl">{step.digits.join("")}</span>
          </li>
        ))}
      </ol>
    );
  }

  const nameOf = ({ symbol, detail }: Reading["steps"][number]): string => {
    switch (reading.kind) {
      case "tarot":
        return `${t(`tarot.${symbol as CardSlug}`)}, ${t(`steps.${detail as "upright" | "reversed"}`)}`;
      case "dream":
        return t(`dreams.${symbol as DreamName}`);
      case "siam_si":
        return `${t("steps.stick")} ${detail}`;
      default: {
        const name = t(`steps.${symbol as StepName}`);
        const isPlanet = !["day", "life_path", "number", "root"].includes(symbol);
        return isPlanet ? `${name}, ${t(`weekdays.${detail as Weekday}`)}` : name;
      }
    }
  };
  const stick = reading.kind === "siam_si" ? Number(reading.steps[0]?.detail) : null;
  return (
    <>
      {stick !== null && (
        <p className="mb-5 max-w-[50ch] font-display text-2xl">
          {t(`fortunes.${String(stick % FORTUNES) as "0" | "1" | "2" | "3"}`)}
        </p>
      )}
      <ol className="divide-y divide-rule">
        {reading.steps.map((step, index) => (
          <li key={index} className="flex items-baseline justify-between gap-6 py-2">
            <span>{nameOf(step)}</span>
            <span className="numerals text-2xl">{step.digits.join(" ")}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
