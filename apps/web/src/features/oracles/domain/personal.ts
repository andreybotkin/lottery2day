import { latestAdultBirthday, weekday } from "@/shared/lib/dates";
import { digitalRoot, NUMBER_DIGITS, readSigns, type Reading, type Step } from "./reading";

// Oracles that answer to something personal. The answer never leaves the browser.

export const MAX_DREAMS = 3;

/** In Thai astrology every weekday, here from Sunday on, has a planet with a number of its own. */
export const PLANETS = [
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
  boss: [9, 5],
  tree: [4, 1],
  moon: [1, 5],
} as const;
export type Dream = keyof typeof DREAM_BOOK;
export const DREAMS = Object.keys(DREAM_BOOK) as Dream[];

/** Digits that the visitor chose, `mine`, among those that the main forecast keeps. */
export function readLuckyNumber(digits: string, mine: readonly boolean[]): Reading {
  if (digits.length !== NUMBER_DIGITS || mine.length !== NUMBER_DIGITS) {
    throw new RangeError(`A number has ${NUMBER_DIGITS} digits`);
  }
  const steps: Step[] = [];
  [...digits].forEach((digit, index) => {
    const symbol = mine[index] ? "number" : "forecast";
    const last = steps.at(-1);
    if (last?.symbol === symbol) last.digits += digit;
    else steps.push({ symbol, digits: digit, detail: "" });
  });
  return readSigns("lucky_number", steps, "");
}

/** The Buddhist era, which Thai documents use, is this many years ahead. */
const BUDDHIST_ERA = 543;
const FIRST_BUDDHIST_YEAR = 2400;

/** Reads DDMMYYYY, with a year of either era, as YYYY-MM-DD. There is no 30 February. */
export function parseBirthday(typed: string): string | null {
  if (!/^\d{8}$/.test(typed)) return null;
  const [day, month, year] = [typed.slice(0, 2), typed.slice(2, 4), Number(typed.slice(4))];
  const common = year >= FIRST_BUDDHIST_YEAR ? year - BUDDHIST_ERA : year;
  const written = `${common}-${month}-${day}`;
  const date = new Date(`${written}T00:00:00Z`);
  const exists = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(written);
  return exists && common >= 1900 ? written : null;
}

/** The planet that rules the weekday of a birthday. */
export const planetOf = (bornOn: string) => PLANETS[weekday(bornOn)]!;

/** `bornOn` and `draw` are days written as YYYY-MM-DD. */
export function consultBirthday(bornOn: string, draw: string): Reading {
  if (bornOn > latestAdultBirthday(new Date(draw))) {
    throw new RangeError("The game is for adults");
  }
  const { day, planet, number } = planetOf(bornOn);
  const [, month = "", dayOfMonth = ""] = bornOn.split("-");
  const sum = [...bornOn.replaceAll("-", "")].reduce((total, digit) => total + Number(digit), 0);
  const signs = [
    { symbol: "day", digits: dayOfMonth, detail: "" },
    { symbol: "month", digits: month, detail: "" },
    { symbol: planet, digits: String(number), detail: day },
    { symbol: "life_path", digits: String(digitalRoot(sum)), detail: "" },
  ];
  return readSigns("birthday", signs, "");
}

/** The dreams come into the number in the order in which they were chosen. */
export function consultDream(dreams: readonly Dream[], forecast: string): Reading {
  const chosen = [...new Set(dreams)];
  if (chosen.length === 0 || chosen.length > MAX_DREAMS) {
    throw new RangeError(`Choose one to ${MAX_DREAMS} dreams`);
  }
  const signs = chosen.map((dream) => ({
    symbol: dream,
    digits: DREAM_BOOK[dream].join(""),
    detail: "",
  }));
  return readSigns("dream", signs, forecast);
}
