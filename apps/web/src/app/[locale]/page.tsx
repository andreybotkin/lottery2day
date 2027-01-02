import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { DrawDayTicket } from "@/features/draw-day/DrawDayTicket";
import { drawOfTheDay } from "@/features/draw-day/schedule";
import { DrawCard } from "@/features/draws/DrawCard";
import { getForecastsOf } from "@/features/draws/forecasts";
import { ForecastTicket } from "@/features/forecast/ForecastTicket";
import { HistoryExplorer } from "@/features/history/HistoryExplorer";
import { OracleGrid } from "@/features/oracles/OracleGrid";
import { EditionLink } from "@/features/archive/EditionLink";
import { RecordOwner } from "@/features/archive/RecordOwner";
import {
  findSealedForecast,
  getEditions,
  getForecast,
  getHistory,
  getLatestDraw,
} from "@/shared/api/server";
import { Link } from "@/shared/i18n/navigation";
import { drawMetadata, searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { formatDay } from "@/shared/lib/dates";
import { siteUrl } from "@/shared/lib/site";
import { KeepCurrent } from "@/shared/ui/KeepCurrent";
import { StructuredData } from "@/shared/ui/StructuredData";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const [{ target_date }, latest] = await Promise.all([getForecast(), getLatestDraw()]);
  const day = drawOfTheDay(new Date(), target_date, latest?.held_on);
  if (latest && latest.held_on === day) return drawMetadata(locale, "", latest);
  return searchMetadata(locale, "", "home", { date: formatDay(target_date, locale) });
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  const [t, forecast, latest, history, editions] = await Promise.all([
    getTranslations(),
    getForecast(),
    getLatestDraw(),
    getHistory("consensus", "last2"),
    getEditions(),
  ]);
  const author = editions.find(({ number }) => number === forecast.edition);
  const newer = editions.find(({ status }) => status === "next");
  const day = drawOfTheDay(new Date(), forecast.target_date, latest?.held_on);
  const [forecasts, sealed] = await Promise.all([
    latest ? getForecastsOf(latest.held_on) : {},
    day ? findSealedForecast(day) : null,
  ]);
  const drawn = latest?.held_on === day ? latest : undefined;
  const isNextSealed = forecast.target_date !== day;
  return (
    <div className="space-y-14 lg:space-y-28 lg:pt-4">
      <StructuredData
        data={{
          "@type": "WebSite",
          name: t("site.name"),
          alternateName: "lottery2day.com",
          url: `${siteUrl()}/${locale}`,
          inLanguage: locale,
          description: t("site.description"),
        }}
      />
      {day && (
        <div>
          <DrawDayTicket
            day={day}
            draw={drawn}
            forecast={sealed}
            entries={drawn ? forecasts : {}}
          />
          {!(isNextSealed && drawn?.verification === "confirmed") && <KeepCurrent />}
          {drawn && !isNextSealed && (
            <p className="mt-4 max-w-[75ch] text-soft">{t("drawDay.next")}</p>
          )}
        </div>
      )}
      <div>
        {isNextSealed && (
          <ForecastTicket forecast={forecast} author={author} heading={day ? "h2" : "h1"} />
        )}
        <p className="mt-4 max-w-[75ch] text-soft max-lg:text-sm">{t("forecast.chance")}</p>
        {newer && (
          <p className="mt-3 max-w-[75ch]">
            {t("archive.newer", { date: formatDay(forecast.target_date, locale) })}{" "}
            <EditionLink edition={newer} />
          </p>
        )}
      </div>

      {latest && !drawn && (
        <Section title={t("home.latestTitle")} intro={t("home.latestIntro")}>
          <DrawCard draw={latest} forecasts={forecasts} />
          <Link href="/draws" className="mt-5 button-quiet">
            {t("home.allDraws")}
          </Link>
        </Section>
      )}

      <Section title={t("history.title")} intro={t("history.intro")}>
        {author && <RecordOwner edition={author} />}
        <HistoryExplorer initial={history} nextDraw={forecast.target_date} />
      </Section>

      <Section title={t("home.playTitle")} intro={t("play.intro")}>
        <OracleGrid />
      </Section>
    </div>
  );
}

function Section(props: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-3xl md:text-5xl">{props.title}</h2>
      {props.intro && (
        <p className="mt-2 max-w-[65ch] text-soft lg:mt-3 lg:text-lg">{props.intro}</p>
      )}
      <div className="mt-5 lg:mt-7">{props.children}</div>
    </section>
  );
}
