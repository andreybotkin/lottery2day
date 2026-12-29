import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "th"],
  defaultLocale: "en",
  // `proxy.ts` chooses the language of an address that names none.
  localeDetection: false,
  // `LocaleSwitch` keeps a language picked by hand in local storage, where no server sees it.
  localeCookie: false,
  // Every page names its translations in its own metadata.
  alternateLinks: false,
});

export type Locale = (typeof routing.locales)[number];
