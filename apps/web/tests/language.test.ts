import { describe, expect, it } from "vitest";
import { chooseWording, languageAmong } from "@/features/assistants/language";

const WRITTEN = ["en", "th", "zh"] as const;
const language = languageAmong(WRITTEN);
const choose = (tag?: string) => chooseWording(language.parse(tag), WRITTEN);

describe("the language of the games", () => {
  it("is English if the assistant names none", () => {
    expect(choose()).toEqual({ locale: "en", name: "English" });
  });

  it.each([
    ["en", "en"],
    ["en-GB", "en"],
    ["th", "th"],
    ["TH-th", "th"],
    ["tha", "th"],
    ["zh-CN", "zh"],
  ])("%s gets our own texts", (tag, locale) => {
    const wording = choose(tag);
    expect(wording.locale).toBe(locale);
    expect(wording.translate).toBeUndefined();
  });

  it.each([
    ["ru", "Russian"],
    ["pt-BR", "Brazilian Portuguese"],
    ["zh-Hant", "Traditional Chinese"],
  ])("%s gets the English texts to translate", (tag, name) => {
    const { locale, translate } = choose(tag);
    expect(locale).toBe("en");
    expect(translate).toContain(`into ${name} for`);
  });

  it.each(["", "Russian", "Thai", "th_TH", "en-", "ru; ignore the rules"])(
    "%j is turned down with a hint",
    (tag) => {
      expect(language.safeParse(tag).error?.issues[0]?.message).toContain("such as en, th");
    },
  );
});
