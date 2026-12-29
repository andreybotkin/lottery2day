import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "th"],
  defaultLocale: "en",
  // `proxy.ts` chooses the language of an address that names none, not the browser's settings.
  localeDetection: false,
  // Set by `LocaleSwitch`, when the visitor picks a language, and at no other time.
  localeCookie: false,
});

export type Locale = (typeof routing.locales)[number];
