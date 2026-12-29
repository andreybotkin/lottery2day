import { below, type Random } from "./random";
import { digitsOf, readSigns, type Consensus, type Reading, type Step } from "./reading";

// Oracles that leave it to chance.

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
const SPREAD = 3;
const STICKS = 28;
const NUMBER_DIGITS = 6;
const FACES = 6;
/** Of the 36 results of two dice, the first 30 cover each digit three times. Others are rerolled. */
const FAIR_PAIRS = 30;

/** Draws three cards. A reversed card stands for the digits that complete its own to nine. */
export function consultTarot(consensus: Consensus, random: Random): Reading {
  const deck = MAJOR_ARCANA.map((symbol, value) => ({ symbol, digits: digitsOf(value) }));
  const steps = Array.from({ length: SPREAD }, (): Step => {
    const { symbol, digits } = deck.splice(below(deck.length, random), 1)[0]!;
    return below(2, random) === 1
      ? { symbol, digits: digits.map((digit) => 9 - digit), detail: "reversed" }
      : { symbol, digits, detail: "upright" };
  });
  return readSigns("tarot", steps, consensus, random);
}

/** Shakes the cup until one numbered stick falls out. */
export function consultSiamSi(consensus: Consensus, random: Random): Reading {
  const stick = 1 + below(STICKS, random);
  const steps = [{ symbol: "stick", digits: digitsOf(stick), detail: String(stick) }];
  return readSigns("siam_si", steps, consensus, random);
}

/** Two dice per digit and nothing else: every number is exactly equally likely. */
export function rollDice(random: Random): Reading {
  const steps: Step[] = [];
  while (steps.length < NUMBER_DIGITS) {
    const [first, second] = [below(FACES, random), below(FACES, random)];
    const value = first * FACES + second;
    if (value < FAIR_PAIRS) {
      steps.push({ symbol: "dice", digits: [value % 10], detail: `${first + 1},${second + 1}` });
    }
  }
  return { kind: "dice", steps, number: steps.map((step) => step.digits[0]).join("") };
}
