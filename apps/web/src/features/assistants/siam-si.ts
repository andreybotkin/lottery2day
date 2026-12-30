import { STICKS } from "@/features/oracles/cup";
import { numberSticks } from "@/features/oracles/domain/chance";
import type { Random } from "@/features/oracles/domain/random";
import type { Locale } from "@/shared/i18n/routing";
import type original from "../../../messages/siam_si/es.json";
import omens from "../../../messages/sticks/en.json";
import { howToReadStick } from "./how-to-read";
import { chooseWording, FORTUNE_LANGUAGES, type FortuneLanguage } from "./language";

// Siam Si for its own sake. The stick makes no lottery number here, and nothing in this file knows
// about the lottery. The game that turns a stick into a number is in `games.ts`.

type Texts = typeof original;
type Stick = keyof Texts["sticks"];

/** English and Thai come from the site, so that a stick says the same in both places. */
async function loadSiteTexts(locale: Locale): Promise<Texts> {
  const [{ default: site }, { default: sticks }] = await Promise.all([
    import(`../../../messages/${locale}.json`),
    import(`../../../messages/sticks/${locale}.json`),
  ]);
  return { omens: site.omens, sticks };
}

const loadTexts = async (language: FortuneLanguage): Promise<Texts> =>
  language === "en" || language === "th"
    ? loadSiteTexts(language)
    : (await import(`../../../messages/siam_si/${language}.json`)).default;

/** Lets one of the 28 sticks fall at random. Nothing of it is kept. */
export async function drawStick(tag: string, random: Random) {
  const { locale, name, translate } = chooseWording<FortuneLanguage>(tag, FORTUNE_LANGUAGES);
  const texts = await loadTexts(locale);
  const stick = String(numberSticks(STICKS, random)[0]!) as Stick;
  const { title, text } = texts.sticks[stick];
  return {
    how_to_read: howToReadStick(name),
    ...(translate && { translate }),
    stick: Number(stick),
    omen: texts.omens[omens[stick].omen as keyof Texts["omens"]],
    title,
    text,
  };
}
