import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/shared/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
  },
];

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Lets `proxy.ts` tell a page from the bits that the browser fetches ahead.
  skipProxyUrlNormalize: true,
  headers: async () => [
    { source: "/:path*", headers: securityHeaders },
    // Raw data may be read by anyone, but it is no answer to a search.
    { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
  ],
};

export default withNextIntl(config);
