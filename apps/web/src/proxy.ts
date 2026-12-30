import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { busyPage } from "@/features/busy/page";
import { preferredLocale, UNSETTLED } from "@/features/locale/choose";
import { Limit } from "@/shared/api/limit";
import { routing } from "@/shared/i18n/routing";
import { siteUrl } from "@/shared/lib/site";

const localise = createMiddleware(routing);
const limit = new Limit(120);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const named = routing.locales.find(
    (it) => pathname === `/${it}` || pathname.startsWith(`/${it}/`),
  );
  const locale = named ?? preferredLocale(request.headers.get("accept-language"));

  const seconds = isPrefetch(request) ? 0 : limit.wait(request);
  if (seconds) return busyPage(locale, seconds);
  if (named) return localise(request);

  const path = pathname === "/" ? "" : pathname;
  // Not `request.url`: behind the ingress it names our container.
  const target = new URL(`/${locale}${path}${search}${UNSETTLED}`, siteUrl());
  // The answer depends on the visitor, so nobody may cache it for others.
  return NextResponse.redirect(target, { headers: { "Cache-Control": "private, no-store" } });
}

/**
 * The browser fetches a little of every page that a visible link leads to, up to 24 for one page.
 * These answers are nearly free. A caller who forges the headers gets no more than that either.
 */
const isPrefetch = ({ headers }: NextRequest) =>
  headers.get("rsc") === "1" && headers.has("next-router-prefetch");

export const config = {
  // Pages only: no API, no Next.js internals, no files.
  matcher: "/((?!api|mcp|apple-icon|healthz|_next|.*\\..*).*)",
};
