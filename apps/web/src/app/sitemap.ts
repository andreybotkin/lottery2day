import type { MetadataRoute } from "next";
import { ORACLES } from "@/features/oracles/domain/reading";
import { slugOf } from "@/features/oracles/kinds";
import { getArticles, getDrawDates, getEditions, getForecast } from "@/shared/api/server";
import { routing } from "@/shared/i18n/routing";
import { ARCHIVE, BLOG, LIVE_PAGES, POLICY_PAGES, siteUrl } from "@/shared/lib/site";

export const dynamic = "force-dynamic"; // New draws appear without a new build.

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [dates, forecast, articles, editions] = await Promise.all([
    getDrawDates(),
    getForecast(),
    getArticles(routing.defaultLocale),
    getEditions(),
  ]);
  const pages: [path: string, lastModified?: string][] = [
    // The forecast is published right after a result, and these pages change with it.
    ...LIVE_PAGES.map((path): [string, string] => [path, forecast.published_at]),
    ...editions.map(({ number }): [string, string] => [
      `${ARCHIVE}/${number}`,
      forecast.published_at,
    ]),
    ...POLICY_PAGES.map((path): [string] => [path]),
    [BLOG, articles[0]?.published_on],
    ...articles.map(({ slug, published_on }): [string, string] => [
      `${BLOG}/${slug}`,
      published_on,
    ]),
    ...ORACLES.map((kind): [string] => [`/play/${slugOf(kind)}`]),
    ...dates.map((date): [string, string] => [`/draws/${date}`, date]),
  ];
  const address = (locale: string, path: string) =>
    `${siteUrl()}/${locale}${path === "/" ? "" : path}`;
  return pages.flatMap(([path, lastModified]) =>
    routing.locales.map((locale) => ({
      url: address(locale, path),
      lastModified,
      alternates: {
        languages: Object.fromEntries(
          routing.locales.map((other) => [other, address(other, path)]),
        ),
      },
    })),
  );
}
