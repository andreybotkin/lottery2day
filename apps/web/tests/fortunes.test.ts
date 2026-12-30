import { describe, expect, it } from "vitest";
import { FORTUNE_LANGUAGES } from "@/features/assistants/language";
import { drawStick } from "@/features/assistants/siam-si";
import { readTarot } from "@/features/assistants/tarot";
import { STICKS } from "@/features/oracles/cup";
import { chance } from "@/features/oracles/domain/random";
import english from "../messages/cards/en.json";
import thaiSticks from "../messages/sticks/th.json";

const DECK = Object.keys(english);
const SCRIPTS: Record<(typeof FORTUNE_LANGUAGES)[number], RegExp> = {
  en: /^[\p{Script=Latin}\p{Script=Common}]+$/u,
  es: /^[\p{Script=Latin}\p{Script=Common}]+$/u,
  fr: /^[\p{Script=Latin}\p{Script=Common}]+$/u,
  ru: /^[\p{Script=Cyrillic}\p{Script=Common}]+$/u,
  zh: /^[\p{Script=Han}\p{Script=Common}]+$/u,
  hi: /^[\p{Script=Devanagari}\p{Script=Common}\p{Script=Inherited}]+$/u,
  bn: /^[\p{Script=Bengali}\p{Script=Common}\p{Script=Inherited}]+$/u,
  ar: /^[\p{Script=Arabic}\p{Script=Common}\p{Script=Inherited}]+$/u,
  th: /^[\p{Script=Thai}\p{Script=Common}]+$/u,
};

describe.each(FORTUNE_LANGUAGES)("fortunes in %s", (language) => {
  it("have a name and two meanings for every card", async () => {
    const names = new Set<string>();
    const meanings = new Set<string>();
    for (let round = 0; round < 400; round++) {
      const { cards, translate } = await readTarot(language, chance);
      expect(translate).toBeUndefined();
      expect(new Set(cards.map(({ card }) => card)).size).toBe(3);
      for (const { position, card, meaning } of cards) {
        for (const text of [position, card, meaning]) expect(text).toMatch(SCRIPTS[language]);
        expect(meaning.length).toBeGreaterThan(15);
        names.add(card);
        meanings.add(meaning);
      }
    }
    expect(names.size).toBe(DECK.length);
    expect(meanings.size).toBe(2 * DECK.length);
  });

  it("have a fortune of its own for every stick", async () => {
    const titles = new Map<number, string>();
    const fortunes = new Set<string>();
    const omens = new Set<string>();
    for (let round = 0; round < 1000; round++) {
      const { stick, omen, title, text, translate } = await drawStick(language, chance);
      expect(translate).toBeUndefined();
      for (const it of [omen, title, text]) expect(it).toMatch(SCRIPTS[language]);
      expect(text.length).toBeGreaterThan(30);
      titles.set(stick, title);
      fortunes.add(text);
      omens.add(omen);
    }
    expect(new Set(titles.values()).size).toBe(STICKS);
    expect(fortunes.size).toBe(STICKS);
    expect(omens.size).toBe(4);
  });
});

it("tells the assistant how to make one reading of three cards", async () => {
  const reading = await readTarot("en", () => 0);
  expect(Object.keys(reading)).toEqual(["how_to_read", "cards"]);
  expect(reading.how_to_read[0]).toContain("in English");
  expect(reading.cards.map(({ position }) => position)).toEqual(["Past", "Present", "Future"]);
  expect(reading.cards[0]).toMatchObject({
    card: "The Magician",
    reversed: false,
    meaning: english.magician.upright,
  });
});

it("asks to translate the English original into any other language", async () => {
  const reading = await readTarot("pt-BR", () => 0);
  expect(reading.translate).toContain("into Brazilian Portuguese");
  expect(reading.how_to_read[0]).toContain("in Brazilian Portuguese");
  expect(reading.cards[0]!.card).toBe("The Magician");
});

it("reads one stick, in Thai as on the site", async () => {
  const fortune = await drawStick("th-TH", () => 0);
  expect(Object.keys(fortune)).toEqual(["how_to_read", "stick", "omen", "title", "text"]);
  expect(fortune).toMatchObject({ stick: 2, omen: "ดี", title: thaiSticks["2"].title });
  expect((await drawStick("de", chance)).translate).toContain("into German");
});

it("has nothing to do with the lottery", async () => {
  const fortunes = [await readTarot("de", chance), await drawStick("de", chance)];
  expect(JSON.stringify(fortunes)).not.toMatch(/lotter|forecast|six-digit|for_draw/i);
});
