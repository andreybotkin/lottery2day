import { shuffleDeck, SPREAD } from "@/features/oracles/domain/chance";
import type { Random } from "@/features/oracles/domain/random";
import type { Locale } from "@/shared/i18n/routing";
import type original from "../../../messages/tarot/es.json";
import { howToReadCards } from "./how-to-read";
import { chooseWording, FORTUNE_LANGUAGES, type FortuneLanguage } from "./language";

// Tarot for its own sake. The cards make no number here, and nothing in this file knows about the
// lottery. The game that turns cards into a number is in `games.ts`.

type Texts = typeof original;
type Card = keyof Texts["cards"];

/** English and Thai come from the site, so that a card says the same in both places. */
async function loadSiteTexts(locale: Locale): Promise<Texts> {
  const [{ default: site }, { default: meanings }] = await Promise.all([
    import(`../../../messages/${locale}.json`),
    import(`../../../messages/cards/${locale}.json`),
  ]);
  const cards = Object.entries<string>(site.tarot).map(([card, name]) => [
    card,
    { name, ...meanings[card] },
  ]);
  return { spread: site.spread, cards: Object.fromEntries(cards) };
}

const loadTexts = async (language: FortuneLanguage): Promise<Texts> =>
  language === "en" || language === "th"
    ? loadSiteTexts(language)
    : (await import(`../../../messages/tarot/${language}.json`)).default;

/** Lays three cards at random for the past, the present and the future. Nothing of it is kept. */
export async function readTarot(tag: string, random: Random) {
  const { locale, name, translate } = chooseWording<FortuneLanguage>(tag, FORTUNE_LANGUAGES);
  const { spread, cards } = await loadTexts(locale);
  return {
    how_to_read: howToReadCards(name),
    ...(translate && { translate }),
    cards: shuffleDeck(random)
      .slice(0, SPREAD)
      .map(({ symbol, detail }, place) => {
        const card = cards[symbol as Card];
        const side = detail as "upright" | "reversed";
        return {
          position: spread[String(place) as keyof Texts["spread"]],
          card: card.name,
          reversed: side === "reversed",
          meaning: card[side],
        };
      }),
  };
}
