export const REPOSITORY = "https://github.com/andreybotkin/lottery2day";

/** The public address of the site, used in metadata, the sitemap and structured data. */
export const siteUrl = () => process.env.SITE_URL ?? "http://localhost:3000";

export const PAGES = [
  "/",
  "/history",
  "/play",
  "/arena",
  "/lab",
  "/draws",
  "/world",
  "/method",
  "/cookies",
] as const;
