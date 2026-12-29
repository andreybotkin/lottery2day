import { describe, expect, it } from "vitest";
import { DRAWN_GAMES, explainGame, playGame } from "@/features/assistants/games";
import { chance } from "@/features/oracles/domain/random";
import { ORACLES } from "@/features/oracles/domain/reading";

const OUTLOOK = { draw: "2027-01-02", number: "482913" };
const LOCALES = ["en", "th"] as const;

/** `undefined` disappears from JSON, so a missing text would go unnoticed. */
function expectComplete(value: unknown) {
  if (value !== null && typeof value === "object") Object.values(value).forEach(expectComplete);
  else expect(value ?? "").not.toBe("");
}

describe.each(LOCALES)("in %s", (locale) => {
  it.each(DRAWN_GAMES)("%s explains every part of its number", async (game) => {
    for (let round = 0; round < 100; round++) {
      const { number, parts, ...rest } = await playGame(game, locale, OUTLOOK, chance);
      expect(number).toMatch(/^\d{6}$/);
      expect(parts.map(({ digits }) => digits).join("")).toBe(number);
      expectComplete({ parts, ...rest });
    }
  });

  it.each(ORACLES)("the rules of %s are complete", async (game) => {
    const rules = await explainGame(game, locale, OUTLOOK);
    expectComplete(rules);
    expect(rules.page).toMatch(new RegExp(`/${locale}/play/[a-z-]+$`));
  });
});

it("names the cards, the stick and the dice", async () => {
  const first = () => 0;
  const cards = await playGame("tarot", "en", OUTLOOK, first);
  expect(cards.parts[0]).toMatchObject({ position: "Past", card: "The Magician", digits: "01" });
  const stick = await playGame("siam_si", "en", OUTLOOK, first);
  expect(stick.parts).toMatchObject([
    { digits: "4829", from: "Main forecast" },
    { digits: "02", stick: 2, title: expect.any(String), text: expect.any(String) },
  ]);
  const dice = await playGame("dice", "en", OUTLOOK, first);
  expect(dice.parts[0]).toEqual({ digits: "2", dice: [1, 1] });
});

it("gives an assistant all it needs to work a number out", async () => {
  expect(await explainGame("dream", "en", OUTLOOK)).toMatchObject({
    main_forecast: { number: "482913" },
    example: { given: ["Snake", "Elephant"], number: "485691" },
  });
  // 5 December 1990 was a Wednesday, and 1 + 9 + 9 + 0 + 1 + 2 + 0 + 5 = 27, so 9.
  expect(await explainGame("birthday", "en", OUTLOOK)).toMatchObject({
    example: { given: "1990-12-05", number: "051249" },
  });
  expect(await explainGame("lucky_number", "en", OUTLOOK)).toMatchObject({
    example: { given: "8 in the last place", number: "482918" },
  });
});
