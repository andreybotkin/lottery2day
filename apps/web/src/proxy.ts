import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { CHOSEN_LOCALE, chooseLocale, UNSETTLED } from "@/features/locale/choose";
import { originOf } from "@/features/locale/country";
import { routing } from "@/shared/i18n/routing";

const localise = createMiddleware(routing);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const named = routing.locales.some(
    (it) => pathname === `/${it}` || pathname.startsWith(`/${it}/`),
  );
  if (named) return localise(request);

  const [locale, settled] = chooseLocale(
    request.cookies.get(CHOSEN_LOCALE)?.value,
    originOf(request.headers.get("x-forwarded-for")),
  );
  const path = pathname === "/" ? "" : pathname;
  const target = new URL(`/${locale}${path}${search}${settled ? "" : UNSETTLED}`, request.url);
  // The answer depends on the visitor, so nobody may cache it for others.
  return NextResponse.redirect(target, { headers: { "Cache-Control": "private, no-store" } });
}

export const config = {
  // Pages only: no API, no Next.js internals, no files.
  matcher: "/((?!api|healthz|_next|.*\\..*).*)",
};
