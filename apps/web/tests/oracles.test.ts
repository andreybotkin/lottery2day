import { describe, expect, it } from "vitest";
import { consultSiamSi, consultTarot, rollDice } from "@/features/oracles/domain/chance";
import {
  consultBirthday,
  consultDream,
  consultLuckyNumber,
  DREAMS,
} from "@/features/oracles/domain/personal";
import { chance, pick, seeded } from "@/features/oracles/domain/random";
import { digitalRoot, readSigns } from "@/features/oracles/domain/reading";

const UNIFORM = Array.from({ length: 6 }, () => Array<number>(10).fill(0.1));
const DRAW = "2027-01-02";

const times = <T>(count: number, make: (index: number) => T) =>
  Array.from({ length: count }, (_, index) => make(index));

/** How often each digit occurs in `numbers`. */
const countDigits = (numbers: readonly string[]) =>
  times(10, (digit) => numbers.join("").split(String(digit)).length - 1);

describe("randomness", () => {
  it("repeats itself for the same text only", () => {
    const [a, b, c] = [seeded("a"), seeded("a"), seeded("b")];
    const first = times(5, a);
    expect(times(5, b)).toEqual(first);
    expect(times(5, c)).not.toEqual(first);
  });

  it("stays between 0 and 1", () => {
    for (const value of [...times(1000, chance), ...times(1000, seeded("a"))]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("picks by weight", () => {
    const random = seeded("weights");
    const picks = times(10_000, () => pick([1, 0, 3], random));
    expect(picks).not.toContain(1);
    expect(picks.filter((it) => it === 2).length / picks.length).toBeCloseTo(0.75, 1);
  });
});

describe("personal oracles", () => {
  it("repeat themselves for the same draw", () => {
    const reading = consultLuckyNumber(7, UNIFORM, DRAW);
    expect(consultLuckyNumber(7, UNIFORM, DRAW)).toEqual(reading);
    expect(consultLuckyNumber(7, UNIFORM, "2027-01-17").number).not.toBe(reading.number);
  });

  it("favour a lucky number", () => {
    const numbers = times(336, (index) => consultLuckyNumber(7, UNIFORM, `draw ${index}`).number);
    const counts = countDigits(numbers);
    const others = counts.filter((_, digit) => digit !== 7);
    expect(counts[7]).toBeGreaterThan(2 * Math.max(...others));
  });

  it("accept lucky numbers from 0 to 999999", () => {
    expect(consultLuckyNumber(0, UNIFORM, DRAW).number).toMatch(/^\d{6}$/);
    for (const number of [-1, 1.5, 1_000_000, NaN]) {
      expect(() => consultLuckyNumber(number, UNIFORM, DRAW)).toThrow(RangeError);
    }
  });

  it("read a birthday by the planet of its weekday", () => {
    // 5 December 1990 was a Wednesday, the day of Mercury, whose number is 4.
    expect(consultBirthday("1990-12-05", UNIFORM, DRAW).steps).toEqual([
      { symbol: "day", digits: [5], detail: "5" },
      { symbol: "mercury", digits: [4], detail: "wednesday" },
      { symbol: "life_path", digits: [9], detail: "1990-12-05" },
    ]);
  });

  it("read birthdays of adults only", () => {
    expect(() => consultBirthday("2007-01-02", UNIFORM, DRAW)).not.toThrow();
    expect(() => consultBirthday("2007-01-03", UNIFORM, DRAW)).toThrow(RangeError);
  });

  it("read one to three dreams, in any order", () => {
    expect(consultDream(["snake"], UNIFORM, DRAW).steps[0]?.digits).toEqual([5, 6]);
    expect(consultDream(["snake", "cat"], UNIFORM, DRAW)).toEqual(
      consultDream(["cat", "snake"], UNIFORM, DRAW),
    );
    expect(() => consultDream([], UNIFORM, DRAW)).toThrow(RangeError);
    expect(() => consultDream(DREAMS.slice(0, 4), UNIFORM, DRAW)).toThrow(RangeError);
  });
});

describe("oracles of chance", () => {
  it("draw three different cards", () => {
    const random = seeded("tarot");
    for (const { steps, number } of times(200, () => consultTarot(UNIFORM, random))) {
      expect(new Set(steps.map((step) => step.symbol)).size).toBe(3);
      expect(number).toMatch(/^\d{6}$/);
    }
  });

  it("shake one of 28 sticks out of the cup", () => {
    const random = seeded("sticks");
    const sticks = times(1000, () => Number(consultSiamSi(UNIFORM, random).steps[0]?.detail));
    expect([...new Set(sticks)].sort((a, b) => a - b)).toEqual(times(28, (index) => index + 1));
  });

  it("give every digit the same chance with dice", () => {
    const random = seeded("dice");
    for (const count of countDigits(times(5000, () => rollDice(random).number))) {
      expect(Math.abs(count - 3000)).toBeLessThan(240);
    }
  });
});

describe("signs", () => {
  it("do not fill the whole number when they repeat", () => {
    const random = seeded("signs");
    const signs = times(3, () => ({ symbol: "same", digits: [1], detail: "" }));
    const numbers = times(2000, () => readSigns("tarot", signs, UNIFORM, random).number);
    const ones = countDigits(numbers)[1]! / 12_000;
    expect(ones).toBeGreaterThan(0.3);
    expect(ones).toBeLessThan(0.5);
    expect(numbers.filter((it) => it === "111111").length).toBeLessThan(40);
  });

  it("follow a consensus that is sure", () => {
    const sure = times(6, (position) => times(10, (digit) => (digit === position ? 1 : 0)));
    expect(readSigns("tarot", [], sure, chance).number).toBe("012345");
  });

  it("have a digital root", () => {
    expect([0, 9, 10, 1990].map(digitalRoot)).toEqual([0, 9, 1, 1]);
  });
});
