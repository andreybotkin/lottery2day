import { routing, type Locale } from "@/shared/i18n/routing";

/** Local storage key with the language that the visitor picked by hand. */
export const CHOSEN_LOCALE = "lottery2day.locale";

/** Marks an address whose language came from the browser's settings. See `SettleLocale`. */
export const UNSETTLED = "#auto";

/** The language of ours that an Accept-Language header asks for most, or else English. */
export function preferredLocale(acceptLanguage: string | null): Locale {
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map((entry) => {
      const [tag = "", ...parameters] = entry.trim().toLowerCase().split(";");
      const quality = parameters
        .find((it) => it.trim().startsWith("q="))
        ?.trim()
        .slice(2);
      return { language: tag.split("-")[0], quality: Number(quality ?? 1) };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality);
  for (const { language } of wanted) {
    const locale = routing.locales.find((it) => it === language);
    if (locale) return locale;
  }
  return routing.defaultLocale;
}
