import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { DrawCard } from "@/features/draws/DrawCard";
import { ForecastTicket } from "@/features/forecast/ForecastTicket";
import { HistoryExplorer } from "@/features/history/HistoryExplorer";
import { OracleGrid } from "@/features/oracles/OracleGrid";
import { getDraws, getForecast, getHistory, getLotteries } from "@/shared/api/server";
import { Link } from "@/shared/i18n/navigation";
import { Disclaimer } from "@/shared/ui/Disclaimer";

export default async function HomePage() {
  const [t, forecast, history, draws, lotteries] = await Promise.all([
    getTranslations(),
    getForecast(),
    getHistory("consensus", "last2"),
    getDraws(1),
    getLotteries(),
  ]);
  const latest = draws.items[0];
  const upcoming = lotteries.filter((lottery) => lottery.status === "in_development");
  return (
    <div className="space-y-20 pt-6 md:space-y-28">
      <div>
        <ForecastTicket forecast={forecast} />
        <div className="mt-4 max-w-[75ch] space-y-3 text-soft">
          <Disclaimer />
          <p>{t("forecast.chance")}</p>
        </div>
      </div>

      <Section title={t("history.title")} intro={t("history.intro")}>
        <HistoryExplorer initial={history} nextDraw={forecast.target_date} />
      </Section>

      <Section title={t("home.playTitle")} intro={t("play.intro")}>
        <OracleGrid />
      </Section>

      {latest && (
        <Section title={t("home.latestTitle")}>
          <DrawCard draw={latest} />
          <Link href="/draws" className="mt-5 button-quiet">
            {t("home.allDraws")}
          </Link>
        </Section>
      )}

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

function Section(props: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-3xl md:text-5xl">{props.title}</h2>
      {props.intro && <p className="mt-3 max-w-[65ch] text-lg text-soft">{props.intro}</p>}
      <div className="mt-7">{props.children}</div>
    </section>
  );
}
