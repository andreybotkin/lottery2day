import type { MetadataRoute } from "next";
import { siteUrl } from "@/shared/lib/site";

export const dynamic = "force-dynamic"; // The address of the site is known only at run time.

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/v1/" },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
