import { useTranslations } from "next-intl";
import { useState } from "react";
import { consultDream, DREAM_BOOK, DREAMS, MAX_DREAMS, type Dream } from "./domain/personal";
import { NUMBER_DIGITS } from "./domain/reading";
import type { GameProps } from "./game";
import { Slots } from "./Slots";

export function DreamGame({ forecast, onReading }: GameProps) {
  const t = useTranslations();
  const [dreams, setDreams] = useState<readonly Dream[]>([]);
  const toggle = (dream: Dream) => {
    setDreams(dreams.includes(dream) ? dreams.filter((it) => it !== dream) : [...dreams, dream]);
    onReading(null);
  };
  const digits = dreams.map((dream) => DREAM_BOOK[dream].join("")).join("");
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (dreams.length > 0) onReading(consultDream(dreams, forecast));
      }}
    >
      <fieldset>
        <legend className="font-semibold">{t("play.dream.label")}</legend>
        {/* The list is long, so the number stays in sight. */}
        <div className="sticky top-0 z-10 mt-1 bg-paper py-2">
          <div className="max-w-md">
            <Slots digits={digits.padStart(NUMBER_DIGITS)} />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {DREAMS.map((dream) => {
            const isChosen = dreams.includes(dream);
            return (
              <button
                key={dream}
                type="button"
                aria-pressed={isChosen}
                disabled={!isChosen && dreams.length === MAX_DREAMS}
                onClick={() => toggle(dream)}
                className="group button-quiet gap-2 px-3.5 aria-pressed:border-day aria-pressed:bg-day aria-pressed:text-on-day"
              >
                {t(`dreams.${dream}`)}
                <span className="numerals text-lg text-day group-aria-pressed:text-on-day">
                  {DREAM_BOOK[dream].join("")}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <button type="submit" className="button-primary max-lg:w-full" disabled={dreams.length === 0}>
        {t("play.ask")}
      </button>
    </form>
  );
}
