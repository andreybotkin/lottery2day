export const REPOSITORY = "https://github.com/andreybotkin/lottery2day";

/** Where people reach the operator about their data. */
export const CONTACT = "privacy@lottery2day.com";

/** The public address of the site, used in metadata, the sitemap and structured data. */
export const siteUrl = () => process.env.SITE_URL ?? "http://localhost:3000";

/** Where to read about what we tried. */
export const BLOG = "/blog";

/** Every version of the main forecast, each at its own address. */
export const ARCHIVE = "/models";

/** Pages that change with every draw. */
export const LIVE_PAGES = ["/", "/history", "/play", "/lab", ARCHIVE, "/draws"] as const;
export const POLICY_PAGES = [
  "/method",
  "/cookies",
  "/privacy",
  "/terms",
  "/responsible-play",
] as const;
