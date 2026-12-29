import { describe, expect, it } from "vitest";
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
  parseBirthday,
  readLuckyNumber,
} from "@/features/oracles/domain/personal";
import { chance } from "@/features/oracles/domain/random";
import { digitalRoot, type Reading } from "@/features/oracles/domain/reading";

const FORECAST = "482913";
const DRAW = "2027-01-02";

const times = <T>(count: number, make: (index: number) => T) =>
  Array.from({ length: count }, (_, index) => make(index));

/** What each part of the number is called and what it adds. */
const partsOf = ({ steps }: Reading) => steps.map(({ symbol, digits }) => [symbol, digits]);

it("chance stays between 0 and 1", () => {
  for (const value of times(1000, chance)) {
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  }
});

it("every number has six digits, and its steps spell it out", () => {
  const readings = [
    ...times(200, () => readCards(shuffleDeck(chance).slice(0, SPREAD))),
    ...times(36, (index) => readDice(times(6, () => [1 + (index % 6), 1 + Math.floor(index / 6)]))),
    ...times(28, (index) => readStick(index + 1, FORECAST)),
    ...times(64, (bits) =>
      readLuckyNumber(
        FORECAST,
        times(6, (place) => Boolean(bits & (1 << place))),
      ),
    ),
    ...times(3, (index) => consultDream(DREAMS.slice(0, index + 1), FORECAST)),
    consultBirthday("1990-12-05", DRAW),
  ];
  for (const { steps, number } of readings) {
    expect(number).toMatch(/^\d{6}$/);
    expect(steps.map(({ digits }) => digits).join("")).toBe(number);
  }
});

describe("personal oracles", () => {
  it("tell the digits of the visitor from those of the forecast", () => {
    const mine = [false, true, true, false, false, true];
    expect(partsOf(readLuckyNumber("477917", mine))).toEqual([
      ["forecast", "4"],
      ["number", "77"],
      ["forecast", "91"],
      ["number", "7"],
    ]);
  });

  it("read lucky numbers of six digits only", () => {
    expect(() =>
      readLuckyNumber(
        "12345",
        times(5, () => true),
      ),
    ).toThrow(RangeError);
    expect(() => readLuckyNumber("123456", [])).toThrow(RangeError);
  });

  it("read a birthday by its day, its month, its planet and its sum", () => {
    // 5 December 1990 was a Wednesday, the day of Mercury, whose number is 4.
    expect(partsOf(consultBirthday("1990-12-05", DRAW))).toEqual([
      ["day", "05"],
      ["month", "12"],
      ["mercury", "4"],
      ["life_path", "9"],
    ]);
  });

  it("read birthdays of adults only", () => {
    expect(() => consultBirthday("2007-01-02", DRAW)).not.toThrow();
    expect(() => consultBirthday("2007-01-03", DRAW)).toThrow(RangeError);
  });

  it("read a typed birthday in either era", () => {
    expect(parseBirthday("05121990")).toBe("1990-12-05");
    expect(parseBirthday("05122533")).toBe("1990-12-05");
    expect(parseBirthday("29022000")).toBe("2000-02-29");
    for (const typed of [
      "",
      "0512199",
      "30022000",
      "29022001",
      "00121990",
      "05131990",
      "05121890",
    ]) {
      expect(parseBirthday(typed)).toBeNull();
    }
  });

  it("read one to three dreams in the order of the visitor", () => {
    expect(consultDream(["snake"], FORECAST).number).toBe("482956");
    expect(consultDream(["snake", "cat"], FORECAST).number).toBe("485642");
    expect(consultDream(["cat", "snake", "dog"], FORECAST).number).toBe("425611");
    expect(() => consultDream([], FORECAST)).toThrow(RangeError);
    expect(() => consultDream(DREAMS.slice(0, 4), FORECAST)).toThrow(RangeError);
  });

  it("have two digits for every dream", () => {
    for (const digits of Object.values(DREAM_BOOK)) expect(digits.join("")).toMatch(/^\d{2}$/);
  });
});

describe("oracles of chance", () => {
  it("shuffle a full deck, in which every card can lie on top either way", () => {
    const decks = times(2000, () => shuffleDeck(chance));
    for (const deck of decks) expect(new Set(deck.map(({ symbol }) => symbol)).size).toBe(22);
    expect(new Set(decks.map(([top]) => `${top!.symbol} ${top!.detail}`)).size).toBe(44);
  });

  it("read upright cards forwards and reversed ones backwards", () => {
    const digits = new Map(
      times(50, () => shuffleDeck(chance))
        .flat()
        .map((card) => [`${card.symbol} ${card.detail}`, card.digits]),
    );
    expect(digits.get("moon upright")).toBe("18");
    expect(digits.get("moon reversed")).toBe("81");
    expect(digits.get("magician upright")).toBe("01");
    expect(digits.get("fool reversed")).toBe("00");
  });

  it("read cards in the order in which they were taken", () => {
    const card = (symbol: string, digits: string) => ({ symbol, digits, detail: "upright" });
    const cards = [card("moon", "18"), card("magician", "01"), card("fool", "00")];
    expect(readCards(cards).number).toBe("180100");
  });

  it("give every stick in the cup a number of its own", () => {
    const cups = times(1000, () => numberSticks(28, chance));
    for (const cup of cups) {
      expect([...cup].sort((a, b) => a - b)).toEqual(times(28, (index) => index + 1));
    }
    expect(new Set(cups.map(([first]) => first)).size).toBe(28);
  });

  it("put the number of the stick at the end", () => {
    expect(readStick(27, FORECAST).number).toBe("482927");
    expect(readStick(7, FORECAST).number).toBe("482907");
  });

  it("take the last digit of the sum of two dice", () => {
    const { steps, number } = readDice([
      [5, 6],
      [1, 1],
      [4, 6],
      [3, 4],
      [6, 6],
      [1, 2],
    ]);
    expect(steps[0]).toEqual({ symbol: "dice", digits: "1", detail: "5,6" });
    expect(number).toBe("120723");
  });
});

it("a digital root is a single digit", () => {
  expect([0, 9, 10, 1990].map(digitalRoot)).toEqual([0, 9, 1, 1]);
});
