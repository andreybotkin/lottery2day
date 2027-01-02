import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type messages from "../../../messages/en.json";
import type { Draw } from "@/shared/api/types";
import { formatDay } from "@/shared/lib/dates";
import { routing, type Locale } from "./routing";

type Section = "cookies" | "privacy" | "terms" | "responsible-play";
export type SearchEntry = keyof (typeof messages)["seo"];

const OPEN_GRAPH_LOCALES: Record<Locale, string> = { en: "en_US", th: "th_TH" };

const alternates = (locale: Locale, path: string): Metadata["alternates"] => ({
  canonical: `/${locale}${path}`,
  languages: {
    ...Object.fromEntries(routing.locales.map((other) => [other, `/${other}${path}`])),
    "x-default": `/${routing.defaultLocale}${path}`,
  },
});

/** Metadata of a policy, whose title and intro say what people look for. */
export async function policyMetadata(locale: Locale, section: Section): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: section });
  return describe(locale, `/${section}`, t("title"), t("intro"));
}

/** Metadata of an article, which brings its own words. */
export const articleMetadata = (locale: Locale, path: string, title: string, summary: string) =>
  describe(locale, path, title, summary);

/** Metadata of a page that is about one result. */
export const drawMetadata = (locale: Locale, path: string, { held_on, prizes }: Draw) =>
  searchMetadata(locale, path, "draw", {
    date: formatDay(held_on, locale),
    first: prizes.first?.join(", ") ?? "–",
    last2: prizes.last2?.join(", ") ?? "–",
    last3: prizes.last3?.join(", ") ?? "–",
  });

/**
 * Metadata in the words that people type into a search engine. Headings on the page may be more
 * playful. Every description says that this is a game.
 */
export async function searchMetadata(
  locale: Locale,
  path: string,
  entry: SearchEntry,
  values: Record<string, string | number> = {},
): Promise<Metadata> {
  const t = await getTranslations({ locale });
  const description = t(`seo.${entry}.description`, values);
  return describe(
    locale,
    path,
    t(`seo.${entry}.title`, values),
    `${description} ${t("disclaimer.short")}`,
  );
}

const describe = (locale: Locale, path: string, title: string, description: string): Metadata => ({
  title,
  description,
  alternates: alternates(locale, path),
  openGraph: {
    title,
    description,
    type: "website",
    url: `/${locale}${path}`,
    siteName: "Lottery2Day",
    locale: OPEN_GRAPH_LOCALES[locale],
    alternateLocale: routing.locales
      .filter((other) => other !== locale)
      .map((other) => OPEN_GRAPH_LOCALES[other]),
    images: [{ url: `/${locale}/opengraph-image`, width: 1200, height: 630 }],
  },
});
