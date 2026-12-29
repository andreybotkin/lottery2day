import { useLocale, useTranslations } from "next-intl";
import { TARGETS, type Draw, type HistoryEntry, type Target } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { formatDay } from "@/shared/lib/dates";
import { OutcomeBadge } from "@/shared/ui/OutcomeBadge";
import { Verification } from "./Verification";

interface DrawCardProps {
  draw: Draw;
  /** What the main forecast had said about this draw, by prize. */
  forecasts?: Partial<Record<Target, HistoryEntry>>;
}

/** One result, and next to every prize how the main forecast did. */
export function DrawCard({ draw, forecasts }: DrawCardProps) {
  const t = useTranslations();
  const locale = useLocale();
  const simulated = Object.values(forecasts ?? {}).some(({ origin }) => origin === "simulated");
  return (
    <article className="ticket p-4 max-lg:-mx-4 max-lg:rounded-none lg:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h3 className="text-xl lg:text-2xl">
          <Link href={`/draws/${draw.held_on}`}>{formatDay(draw.held_on, locale)}</Link>
        </h3>
        <p className="text-sm text-soft">
          <Verification draw={draw} />
        </p>
      </div>
      <dl className="mt-4 grid grid-cols-6 gap-x-3 gap-y-6 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:gap-x-8">
        {TARGETS.map((prize) => {
          const forecast = forecasts?.[prize];
          return (
            <div
              key={prize}
              className={prize === "first" ? "max-lg:col-span-6" : "max-lg:col-span-2"}
            >
              <dt className="text-xs text-soft lg:text-sm">{t(`prizes.${prize}`)}</dt>
              <dd>
                <span
                  className={`mt-1 block numerals ${prize === "first" ? "text-[17vw] lg:text-7xl" : "text-[clamp(1rem,5.9vw,2.25rem)] lg:text-4xl"}`}
                >
                  {draw.prizes[prize]?.join(" ") ?? "–"}
                </span>
                {forecast && (
                  <span className="mt-2 block text-xs text-soft tabular-nums lg:text-sm">
                    <OutcomeBadge outcome={forecast.outcome} />
                    <span className="mt-1 block">
                      {t("history.picks")}: {forecast.picks.join(", ")}
                    </span>
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {simulated && <p className="mt-5 text-sm text-soft">{t("draws.simulatedForecast")}</p>}
    </article>
  );
}
