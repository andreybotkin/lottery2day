import { expect, it } from "vitest";
import { shuffleDeck } from "@/features/oracles/domain/chance";
import { chance } from "@/features/oracles/domain/random";
import { STICKS } from "@/features/oracles/cup";
import { loadMeanings } from "@/features/oracles/meanings";
import en from "../messages/en.json";

it.each(["en", "th"] as const)("every card has a meaning either way in %s", async (locale) => {
  const { cards } = await loadMeanings("tarot", locale);
  const deck = shuffleDeck(chance).map(({ symbol }) => symbol);
  expect(Object.keys(cards!).sort()).toEqual(deck.sort());
  const texts = Object.values(cards!).flatMap(({ upright, reversed }) => [upright, reversed]);
  expect(new Set(texts).size).toBe(2 * deck.length);
  for (const text of texts) expect(text.length).toBeGreaterThan(30);
});

it.each(["en", "th"] as const)("every stick has a fortune of its own in %s", async (locale) => {
  const sticks = Object.entries((await loadMeanings("siam_si", locale)).sticks!);
  expect(sticks.map(([number]) => Number(number))).toEqual(
    Array.from({ length: STICKS }, (_, index) => index + 1),
  );
  expect(new Set(sticks.map(([, { title }]) => title)).size).toBe(STICKS);
  for (const [, { omen, text }] of sticks) {
    expect(Object.keys(en.omens)).toContain(omen);
    expect(text.length).toBeGreaterThan(50);
  }
});

it("a stick bodes the same in both languages", async () => {
  const omens = async (locale: "en" | "th") =>
    Object.values((await loadMeanings("siam_si", locale)).sticks!).map(({ omen }) => omen);
  expect(await omens("th")).toEqual(await omens("en"));
});
