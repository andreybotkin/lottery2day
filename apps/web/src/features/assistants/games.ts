import { STICKS } from "@/features/oracles/cup";
import {
  numberSticks,
  readCards,
  readDice,
  readStick,
  shuffleDeck,
  SPREAD,
} from "@/features/oracles/domain/chance";
import {
  consultBirthday,
  consultDream,
  DREAM_BOOK,
  DREAMS,
  MAX_DREAMS,
  PLANETS,
  readLuckyNumber,
} from "@/features/oracles/domain/personal";
import { below, type Random } from "@/features/oracles/domain/random";
import { NUMBER_DIGITS, type OracleKind, type Reading } from "@/features/oracles/domain/reading";
import { slugOf } from "@/features/oracles/kinds";
import { loadMeanings, type Meanings } from "@/features/oracles/meanings";
import type { Locale } from "@/shared/i18n/routing";
import { siteUrl } from "@/shared/lib/site";
import type messages from "../../../messages/en.json";

// The games in words, for assistants that have no table to play them on.

/** Games of pure chance. They need nothing from the visitor, so an assistant can play them here. */
export const DRAWN_GAMES = ["tarot", "siam_si", "dice"] as const;
export type DrawnGame = (typeof DRAWN_GAMES)[number];

type Texts = typeof messages;

/** The main forecast for the next draw, which fills the places that a game leaves open. */
export interface Outlook {
  draw: string;
  number: string;
}

const loadTexts = async (locale: Locale): Promise<Texts> =>
  (await import(`../../../messages/${locale}.json`)).default;

const drawReading: Record<DrawnGame, (random: Random, forecast: string) => Reading> = {
  tarot: (random) => readCards(shuffleDeck(random).slice(0, SPREAD)),
  siam_si: (random, forecast) => readStick(numberSticks(STICKS, random)[0]!, forecast),
  dice: (random) => {
    const roll = () => 1 + below(6, random);
    return readDice(Array.from({ length: NUMBER_DIGITS }, () => [roll(), roll()] as const));
  },
};

/** Says for every part of the number where it comes from and, for a card or a stick, what it means. */
const describeSteps = ({ steps }: Reading, texts: Texts, { cards, sticks }: Meanings) =>
  steps.map(({ symbol, digits, detail }, index) => {
    if (symbol === "dice") return { digits, dice: detail.split(",").map(Number) };
    if (symbol === "stick") {
      const { omen, title, text } = sticks![detail as keyof typeof sticks];
      return {
        digits,
        stick: Number(detail),
        omen: texts.omens[omen as keyof Texts["omens"]],
        title,
        text,
      };
    }
    if (cards && symbol in cards) {
      const side = detail as "upright" | "reversed";
      return {
        digits,
        position: texts.spread[String(index) as keyof Texts["spread"]],
        card: texts.tarot[symbol as keyof Texts["tarot"]],
        reversed: side === "reversed",
        meaning: cards[symbol as keyof typeof cards][side],
      };
    }
    const names: Record<string, string> = { ...texts.dreams, ...texts.steps };
    return { digits, from: names[symbol]! };
  });

const introduce = (game: OracleKind, locale: Locale, texts: Texts) => ({
  game,
  name: texts.play[game].name,
  page: `${siteUrl()}/${locale}/play/${slugOf(game)}`,
});

/** Draws the cards, a stick or the dice at random. Nothing of it is kept. */
export async function playGame(
  game: DrawnGame,
  locale: Locale,
  { draw, number: forecast }: Outlook,
  random: Random,
) {
  const [texts, meanings] = await Promise.all([loadTexts(locale), loadMeanings(game, locale)]);
  const reading = drawReading[game](random, forecast);
  return {
    ...introduce(game, locale, texts),
    how_the_number_is_made: texts.play[game].help,
    for_draw: draw,
    number: reading.number,
    parts: describeSteps(reading, texts, meanings),
  };
}

const EXAMPLE_BIRTHDAY = "1990-12-05";

/**
 * What an assistant needs to work a number out in its own conversation. A birthday, a dream or a
 * lucky number therefore never has to be sent to us.
 */
export async function explainGame(game: OracleKind, locale: Locale, outlook: Outlook) {
  const texts = await loadTexts(locale);
  const { draw, number: forecast } = outlook;
  const main_forecast = { for_draw: draw, number: forecast };
  const example = (given: unknown, reading: Reading) => ({
    given,
    number: reading.number,
    parts: describeSteps(reading, texts, {}),
  });
  const rules = introduce(game, locale, texts);
  switch (game) {
    case "dream": {
      const dreams = DREAMS.slice(0, 2);
      return {
        ...rules,
        steps: `Take one to ${MAX_DREAMS} different dreams from the book, in the order the person names them, and write their digits one after another. Put the first digits of the main forecast before them until there are ${NUMBER_DIGITS}.`,
        note: texts.play.dream.bookHelp,
        main_forecast,
        dream_book: DREAMS.map((dream) => ({
          dream: texts.dreams[dream],
          digits: DREAM_BOOK[dream].join(""),
        })),
        example: example(
          dreams.map((dream) => texts.dreams[dream]),
          consultDream(dreams, forecast),
        ),
      };
    }
    case "birthday":
      return {
        ...rules,
        steps:
          "Write one after another: the day in two digits, the month in two digits, the number of the planet of the weekday, and all digits of the date (year of the common era, not the Buddhist one) added up again and again until one digit is left. Only for people who are at least 20 on the day of the draw.",
        for_draw: draw,
        planets: PLANETS.map(({ day, planet, number }) => ({
          weekday: texts.weekdays[day],
          planet: texts.steps[planet],
          number,
        })),
        example: example(EXAMPLE_BIRTHDAY, consultBirthday(EXAMPLE_BIRTHDAY, draw)),
      };
    case "lucky_number": {
      const other = (Number(forecast.at(-1)) + 5) % 10;
      return {
        ...rules,
        steps:
          "Start with the main forecast. The person replaces as many of its digits as they like, each in its own place.",
        main_forecast,
        example: example(
          `${other} in the last place`,
          readLuckyNumber(forecast.slice(0, -1) + other, [false, false, false, false, false, true]),
        ),
      };
    }
    default:
      return {
        ...rules,
        how_the_number_is_made: texts.play[game].help,
        steps: "Call play_game to draw at random.",
        main_forecast,
      };
  }
}
