import type { MetadataRoute } from "next";
import { siteUrl } from "@/shared/lib/site";

export const dynamic = "force-dynamic"; // The address of the site is known only at run time.

/** Search engines and AI assistants are welcome everywhere, the public API included. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
