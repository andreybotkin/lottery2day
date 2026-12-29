import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../globals.css";
import { AgeGate } from "@/features/age/AgeGate";
import { OpenAgeGate } from "@/features/age/OpenAgeGate";
import { Analytics } from "@/features/consent/Analytics";
import { ConsentBanner } from "@/features/consent/ConsentBanner";
import { SettleLocale } from "@/features/locale/SettleLocale";
import { Footer } from "@/features/shell/Footer";
import { Header } from "@/features/shell/Header";
import { TabBar } from "@/features/shell/TabBar";
import { getForecast } from "@/shared/api/server";
import { describe } from "@/shared/i18n/metadata";
import { routing } from "@/shared/i18n/routing";
import { weekday } from "@/shared/lib/dates";
import { siteUrl } from "@/shared/lib/site";

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eee1f4" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1022" },
  ],
};

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "site" });
  return {
    ...describe(locale, "", t("title"), t("description")),
    metadataBase: new URL(siteUrl()),
    title: { default: t("title"), template: `%s | ${t("name")}` },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "nav" });
  // The frame of the site must stand even while the engine is away.
  const nextDraw = await getForecast().then(
    (forecast) => forecast.target_date,
    () => null,
  );
  const containerId = process.env.GTM_CONTAINER_ID;
  return (
    <html lang={locale} data-day={nextDraw ? weekday(nextDraw) : undefined}>
      <head>
        <SettleLocale />
      </head>
      <body className="flex min-h-dvh flex-col max-lg:pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
        <NextIntlClientProvider>
          <AgeGate />
          <OpenAgeGate />
          <a
            href="#content"
            className="fixed top-2 left-2 z-50 button-primary -translate-y-20 focus:translate-y-0"
          >
            {t("skip")}
          </a>
          <Header />
          <main id="content" className="page flex-1">
            {children}
          </main>
          <Footer nextDraw={nextDraw} />
          <TabBar />
          {containerId && (
            <>
              <ConsentBanner />
              <Analytics containerId={containerId} />
            </>
          )}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
