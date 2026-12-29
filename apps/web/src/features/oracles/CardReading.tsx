import { useTranslations } from "next-intl";
import type { Step } from "./domain/reading";
import type { Meanings } from "./meanings";
import type { CardSlug } from "./TarotCards";

export const SPREAD_PLACES = ["0", "1", "2"] as const;

/** What the three cards say about the past, the present and the future. */
export function CardReading({ cards, meanings }: { cards: readonly Step[]; meanings: Meanings }) {
  const t = useTranslations();
  return (
    <section className="reading">
      <h2 className="text-2xl">{t("play.tarot.reading")}</h2>
      <ol className="mt-3 divide-y divide-rule">
        {SPREAD_PLACES.map((place) => {
          const { symbol, detail } = cards[Number(place)]!;
          const card = symbol as CardSlug;
          const isReversed = detail === "reversed";
          return (
            <li key={place} className="py-3">
              <p className="font-semibold">
                <span className="text-day">{t(`spread.${place}`)}</span>
                {" · "}
                {t(`tarot.${card}`)}
                {isReversed && `, ${t("steps.reversed")}`}
              </p>
              <p className="mt-1 max-w-[60ch]">
                {meanings.cards?.[card][isReversed ? "reversed" : "upright"]}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
