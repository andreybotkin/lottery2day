export const REPOSITORY = "https://github.com/andreybotkin/lottery2day";

/** Where people reach the operator about their data. */
export const CONTACT = "privacy@lottery2day.com";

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
  "/privacy",
  "/terms",
  "/responsible-play",
] as const;
