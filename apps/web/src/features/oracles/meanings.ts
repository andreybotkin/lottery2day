import type { Locale } from "@/shared/i18n/routing";
import type cards from "../../../messages/cards/en.json";
import type sticks from "../../../messages/sticks/en.json";
import type { OracleKind } from "./domain/reading";

/** What each card and each stick means, apart from its digits. */
export interface Meanings {
  cards?: typeof cards;
  sticks?: typeof sticks;
}

/** These texts are long, so only the page of the oracle that needs them gets them. */
export async function loadMeanings(kind: OracleKind, locale: Locale): Promise<Meanings> {
  switch (kind) {
    case "tarot":
      return { cards: (await import(`../../../messages/cards/${locale}.json`)).default };
    case "siam_si":
      return { sticks: (await import(`../../../messages/sticks/${locale}.json`)).default };
    default:
      return {};
  }
}
