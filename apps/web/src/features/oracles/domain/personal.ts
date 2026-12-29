import { latestAdultBirthday, weekday } from "@/shared/lib/dates";
import { seeded } from "./random";
import {
  digitalRoot,
  digitsOf,
  readSigns,
  type Consensus,
  type OracleKind,
  type Reading,
  type Step,
} from "./reading";

// Oracles that answer to something personal. The same answer gives the same number until the next
// draw, and it never leaves the browser.

export const MAX_LUCKY_NUMBER = 999_999;
export const MAX_DREAMS = 3;

/** In Thai astrology every weekday, here from Sunday on, has a planet with a number of its own. */
const PLANETS = [
  { day: "sunday", planet: "sun", number: 1 },
  { day: "monday", planet: "moon", number: 2 },
  { day: "tuesday", planet: "mars", number: 3 },
  { day: "wednesday", planet: "mercury", number: 4 },
  { day: "thursday", planet: "jupiter", number: 5 },
  { day: "friday", planet: "venus", number: 6 },
  { day: "saturday", planet: "saturn", number: 7 },
] as const;

/** Folk associations in the spirit of Thai dream books. Printed books differ from each other. */
export const DREAM_BOOK = {
  snake: [5, 6],
  elephant: [9, 1],
  monk: [8, 9],
  gold: [8, 2],
  water: [2, 7],
  fire: [3, 7],
  fish: [8, 7],
  tiger: [3, 4],
  baby: [1, 3],
  wedding: [2, 5],
  ghost: [0, 4],
  temple: [9, 8],
  boat: [1, 6],
  flying: [7, 9],
  teeth: [0, 6],
  rain: [3, 2],
  dog: [1, 1],
  cat: [4, 2],
  turtle: [6, 9],
  flowers: [4, 6],
  money: [2, 8],
  tree: [4, 1],
  moon: [1, 5],
} as const;
export type Dream = keyof typeof DREAM_BOOK;
export const DREAMS = Object.keys(DREAM_BOOK) as Dream[];

const read = (
  kind: OracleKind,
  answer: string,
  steps: readonly Step[],
  consensus: Consensus,
  draw: string,
) => readSigns(kind, steps, consensus, seeded(`${kind}|${draw}|${answer}`));

export function consultLuckyNumber(number: number, consensus: Consensus, draw: string): Reading {
  if (!Number.isInteger(number) || number < 0 || number > MAX_LUCKY_NUMBER) {
    throw new RangeError(`A lucky number is between 0 and ${MAX_LUCKY_NUMBER}`);
  }
  const detail = String(number);
  const steps = [
    { symbol: "number", digits: digitsOf(number), detail },
    { symbol: "root", digits: [digitalRoot(number)], detail },
  ];
  return read("lucky_number", detail, steps, consensus, draw);
}

/** `bornOn` and `draw` are days written as YYYY-MM-DD. */
export function consultBirthday(bornOn: string, consensus: Consensus, draw: string): Reading {
  if (bornOn > latestAdultBirthday(new Date(draw))) {
    throw new RangeError("The game is for adults");
  }
  const { day, planet, number } = PLANETS[weekday(bornOn)]!;
  const dayOfMonth = Number(bornOn.slice(-2));
  const sum = [...bornOn.replaceAll("-", "")].reduce((total, digit) => total + Number(digit), 0);
  const steps = [
    { symbol: "day", digits: digitsOf(dayOfMonth), detail: String(dayOfMonth) },
    { symbol: planet, digits: [number], detail: day },
    { symbol: "life_path", digits: [digitalRoot(sum)], detail: bornOn },
  ];
  return read("birthday", bornOn, steps, consensus, draw);
}

export function consultDream(
  dreams: readonly Dream[],
  consensus: Consensus,
  draw: string,
): Reading {
  const chosen = [...new Set(dreams)].sort();
  if (chosen.length === 0 || chosen.length > MAX_DREAMS) {
    throw new RangeError(`Choose one to ${MAX_DREAMS} dreams`);
  }
  const steps = chosen.map((dream) => ({ symbol: dream, digits: DREAM_BOOK[dream], detail: "" }));
  return read("dream", chosen.join(","), steps, consensus, draw);
}
