import type { MetadataRoute } from "next";
import { ORACLES } from "@/features/oracles/domain/reading";
import { slugOf } from "@/features/oracles/kinds";
import { routing } from "@/shared/i18n/routing";
import { PAGES, siteUrl } from "@/shared/lib/site";

export const dynamic = "force-dynamic"; // The address of the site is known only at run time.

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...PAGES, ...ORACLES.map((kind) => `/play/${slugOf(kind)}`)];
  const address = (locale: string, path: string) =>
    `${siteUrl()}/${locale}${path === "/" ? "" : path}`;
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: address(locale, path),
      alternates: {
        languages: Object.fromEntries(
          routing.locales.map((other) => [other, address(other, path)]),
        ),
      },
    })),
  );
}
