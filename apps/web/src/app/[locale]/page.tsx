import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { DrawCard } from "@/features/draws/DrawCard";
import { ForecastTicket } from "@/features/forecast/ForecastTicket";
import { HistoryExplorer } from "@/features/history/HistoryExplorer";
import { OracleGrid } from "@/features/oracles/OracleGrid";
import { getDraws, getForecast, getHistory, getLotteries } from "@/shared/api/server";
import { TARGETS, type ModelHistory } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { Disclaimer } from "@/shared/ui/Disclaimer";

export default async function HomePage() {
  const [t, forecast, draws, lotteries, ...histories] = await Promise.all([
    getTranslations(),
    getForecast(),
    getDraws(1),
    getLotteries(),
    ...TARGETS.map((target) => getHistory("consensus", target)),
  ]);
  const latest = draws.items[0];
  const history = histories.find(({ prize }) => prize === "last2");
  const upcoming = lotteries.filter((lottery) => lottery.status === "in_development");
  return (
    <div className="space-y-14 lg:space-y-28 lg:pt-4">
      <div>
        <ForecastTicket forecast={forecast} />
        <div className="mt-4 max-w-[75ch] space-y-3 text-soft max-lg:text-sm">
          <Disclaimer />
          <p>{t("forecast.chance")}</p>
        </div>
      </div>

      {latest && (
        <Section title={t("home.latestTitle")} intro={t("home.latestIntro")}>
          <DrawCard draw={latest} forecasts={forecastsOf(latest.held_on, histories)} />
          <Link href="/draws" className="mt-5 button-quiet">
            {t("home.allDraws")}
          </Link>
        </Section>
      )}

      {history && (
        <Section title={t("history.title")} intro={t("history.intro")}>
          <HistoryExplorer initial={history} nextDraw={forecast.target_date} />
        </Section>
      )}

      <Section title={t("home.playTitle")} intro={t("play.intro")}>
        <OracleGrid />
      </Section>

      <Section title={t("home.worldTitle")}>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 font-display text-xl text-soft md:text-2xl">
          {upcoming.map((lottery) => (
            <li key={lottery.slug}>{lottery.name}</li>
          ))}
        </ul>
        <Link href="/world" className="mt-5 button-quiet">
          {t("home.worldMore")}
        </Link>
      </Section>
    </div>
  );
}

/** What the main forecast had said about one draw, by prize. */
const forecastsOf = (heldOn: string, histories: readonly ModelHistory[]) =>
  Object.fromEntries(
    histories.flatMap(({ prize, entries }) => {
      const entry = entries.findLast(({ held_on }) => held_on === heldOn);
      return entry ? [[prize, entry]] : [];
    }),
  );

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
