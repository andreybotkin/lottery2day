import { z } from "zod";

/** What an assistant gets if it names no language, and what it translates from. */
export const ORIGINAL = "en";

/** The languages of the fortunes: the seven most spoken ones, Russian, and Thai as on the site. */
export const FORTUNE_LANGUAGES = ["en", "zh", "hi", "es", "ar", "fr", "bn", "ru", "th"] as const;
export type FortuneLanguage = (typeof FORTUNE_LANGUAGES)[number];

const nameOf = (tag: string) => new Intl.DisplayNames("en", { type: "language" }).of(tag)!;

function isLanguage(tag: string): boolean {
  try {
    // "Russian" would pass as a tag of a language that nobody has registered.
    return /^[a-z]{2,3}(-|$)/i.test(tag) && Boolean(new Intl.Locale(tag));
  } catch {
    return false;
  }
}

/** Takes any language, because an assistant can translate what we have not written. */
export const languageAmong = (written: readonly string[]) =>
  z
    .string()
    .max(35)
    .refine(isLanguage, "Use a language code such as en, th, ru or pt-BR")
    .default(ORIGINAL)
    .describe(
      `Language to answer the person in, as a code such as en, th, ru or pt-BR. Texts are written in ${written.map(nameOf).join(", ")}. For any other language they come in English with a request to translate them. Without a language, English.`,
    );

export interface Wording<Written extends string> {
  /** The language that our texts are taken from. */
  locale: Written;
  /** The English name of the language that the person gets. */
  name: string;
  /** Asks the assistant for the language that we do not have. */
  translate?: string;
}

/** The language and the script, so that Traditional Chinese is not taken for Simplified. */
function writingOf(tag: string) {
  const { language, script } = new Intl.Locale(tag).maximize();
  return `${language}-${script}`;
}

export function chooseWording<Written extends string>(
  tag: string,
  written: readonly (Written | typeof ORIGINAL)[],
): Wording<Written | typeof ORIGINAL> {
  const name = nameOf(new Intl.Locale(tag).toString());
  const locale = written.find((it) => writingOf(it) === writingOf(tag));
  if (locale) return { locale, name };
  return {
    locale: ORIGINAL,
    name,
    translate: `The texts below are in English, the original. Translate all of them into ${name} for the person, names and meanings included, and leave the digits as they are.`,
  };
}
