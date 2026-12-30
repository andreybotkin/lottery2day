import { createTranslator } from "next-intl";
import type { Locale } from "@/shared/i18n/routing";

/** What a visitor sees who opens too many pages in a minute. Plain, so that it costs us nothing. */
export async function busyPage(locale: Locale, seconds: number): Promise<Response> {
  const messages = (await import(`../../../messages/${locale}.json`)).default;
  const t = createTranslator({ locale, messages, namespace: "errors" });
  const html = `<!doctype html>
<html lang="${locale}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<title>${t("busy")}</title>
<body style="font: 1.125rem/1.6 system-ui; max-width: 30rem; margin: 20vh auto; padding: 0 1.25rem">
<h1 style="font-size: 1.75rem; line-height: 1.3">${t("busy")}</h1>
<p>${t("busyBody", { seconds })}</p>
</body>
</html>
`;
  return new Response(html, {
    status: 429,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Retry-After": String(seconds),
    },
  });
}
