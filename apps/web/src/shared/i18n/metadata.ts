import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { routing, type Locale } from "./routing";

type Section =
  | "history"
  | "play"
  | "arena"
  | "lab"
  | "world"
  | "method"
  | "cookies"
  | "privacy"
  | "terms"
  | "responsible-play";

const alternates = (locale: Locale, path: string): Metadata["alternates"] => ({
  canonical: `/${locale}${path}`,
  languages: {
    ...Object.fromEntries(routing.locales.map((other) => [other, `/${other}${path}`])),
    "x-default": `/${routing.defaultLocale}${path}`,
  },
});

/** Metadata of a page whose title and intro live in the messages under `section`. */
export async function pageMetadata(locale: Locale, section: Section): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: section });
  const disclaimer = await getTranslations({ locale, namespace: "disclaimer" });
  return describe(locale, `/${section}`, t("title"), `${t("intro")} ${disclaimer("short")}`);
}

export const describe = (
  locale: Locale,
  path: string,
  title: string,
  description: string,
): Metadata => ({
  title,
  description,
  alternates: alternates(locale, path),
  openGraph: { title, description, url: `/${locale}${path}`, siteName: "Lottery2Day", locale },
});
