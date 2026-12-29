import { below, type Random } from "./random";
import { inTwoDigits, readSigns, type Reading, type Step } from "./reading";

// Oracles that leave it to chance. Everything gets its number before the game starts. Which card,
// stick or side comes up is then up to the visitor and to the physics.

const MAJOR_ARCANA = [
  "fool",
  "magician",
  "high_priestess",
  "empress",
  "emperor",
  "hierophant",
  "lovers",
  "chariot",
  "strength",
  "hermit",
  "wheel_of_fortune",
  "justice",
  "hanged_man",
  "death",
  "temperance",
  "devil",
  "tower",
  "star",
  "moon",
  "sun",
  "judgement",
  "world",
] as const;
/** How many cards make a number. */
export const SPREAD = 3;

function shuffled<T>(items: readonly T[], random: Random): T[] {
  const mixed = [...items];
  for (let last = mixed.length - 1; last > 0; last--) {
    const other = below(last + 1, random);
    [mixed[last], mixed[other]] = [mixed[other]!, mixed[last]!];
  }
  return mixed;
}

/** All cards in a random order, each with a number from 00 to 21. Reversed ones read backwards. */
export const shuffleDeck = (random: Random): Step[] =>
  shuffled(MAJOR_ARCANA, random).map((symbol) => {
    const digits = inTwoDigits(MAJOR_ARCANA.indexOf(symbol));
    return below(2, random) === 1
      ? { symbol, digits: [...digits].reverse().join(""), detail: "reversed" }
      : { symbol, digits, detail: "upright" };
  });

export const readCards = (cards: readonly Step[]): Reading => readSigns("tarot", cards, "");

/** Gives every stick in the cup a number from 1 on, in a random order. */
export const numberSticks = (count: number, random: Random): number[] =>
  shuffled(
    Array.from({ length: count }, (_, index) => index + 1),
    random,
  );

export const readStick = (stick: number, forecast: string): Reading =>
  readSigns(
    "siam_si",
    [{ symbol: "stick", digits: inTwoDigits(stick), detail: String(stick) }],
    forecast,
  );

/** Two dice per digit: the last digit of their sum. */
export const readDice = (pairs: readonly (readonly [number, number])[]): Reading =>
  readSigns(
    "dice",
    pairs.map(([first, second]) => ({
      symbol: "dice",
      digits: String((first + second) % 10),
      detail: `${first},${second}`,
    })),
    "",
  );
