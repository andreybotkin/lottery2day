import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/shared/i18n/routing";
import type { Origin } from "./country";

/** Cookie with the language that the visitor picked by hand. */
export const CHOSEN_LOCALE = "NEXT_LOCALE";

/** Marks an address whose language the browser still has to settle. See `SettleLocale`. */
export const UNSETTLED = "#auto";

/**
 * The language for an address that names none: the visitor's own choice, then Thai for Thailand,
 * then English.
 */
export function chooseLocale(
  chosen: string | undefined,
  origin: Origin,
): [Locale, settled: boolean] {
  if (hasLocale(routing.locales, chosen)) return [chosen, true];
  if (origin === "thailand") return ["th", true];
  return [routing.defaultLocale, origin === "elsewhere"];
}
