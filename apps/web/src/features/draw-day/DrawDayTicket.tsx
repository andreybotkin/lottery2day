import { useLocale, useTranslations } from "next-intl";
import { Verification } from "@/features/draws/Verification";
import {
  TARGETS_BY_CHANCE,
  type Draw,
  type Forecast,
  type HistoryEntry,
  type Target,
} from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { formatDay, formatNumber } from "@/shared/lib/dates";
import { Digits } from "@/shared/ui/Digits";
import { OutcomeBadge } from "@/shared/ui/OutcomeBadge";
import { Rosette, Waves } from "@/shared/ui/Rosette";
import { chanceOfAnyHit, hitsOf, type Entries } from "./score";

const SMALL_PRIZES = ["last2", "last3", "front3"] as const;
const NOT_DRAWN_YET = "––––––";

interface DrawDayTicketProps {
  day: string;
  /** Missing while the draw is on. */
  draw?: Draw;
  /** What we had sealed for this draw. */
  forecast: Forecast | null;
  /** How it did, by prize. Follows the result within half a minute. */
  entries: Entries;
}

/** The home page of a draw day: first what came up, then how the sealed forecast did. */
export function DrawDayTicket({ day, draw, forecast, entries }: DrawDayTicketProps) {
  const t = useTranslations();
  const locale = useLocale();
  const first = draw?.prizes.first?.[0];
  return (
    <article className="ticket max-lg:-mx-4 max-lg:rounded-none lg:grid lg:grid-cols-[1fr_25rem] lg:overflow-hidden">
      <div className="relative overflow-hidden p-4 lg:p-8">
        <Waves />
        <div className="relative" aria-live="polite">
          <h1 className="text-[clamp(1.2rem,5.7vw,2.25rem)] lg:text-4xl">
            {t("drawDay.title", { date: formatDay(day, locale) })}
          </h1>
          <p className="text-sm text-soft">
            {draw ? <Verification draw={draw} /> : t("drawDay.waiting")}
          </p>

          <p className="mt-5 text-sm text-soft lg:mt-8">{t("prizes.first")}</p>
          <p className="mt-1 grid grid-cols-6 lg:gap-3">
            <span className="sr-only">{first ?? t("drawDay.notYet")}</span>
            {[...(first ?? NOT_DRAWN_YET)].map((digit, index) => (
              <span
                key={index}
                aria-hidden
                className="relative grid aspect-square place-items-center"
              >
                <Rosette
                  order={index}
                  className="engraving-press absolute inset-0 size-full scale-125"
                />
                <span
                  className={`relative numerals text-[clamp(3rem,14.5vw,6.5rem)] ${first ? "" : "text-soft"}`}
                >
                  {digit}
                </span>
              </span>
            ))}
          </p>

          <dl className="mt-6 grid grid-cols-[2fr_3fr_3fr] gap-x-3 lg:mt-10 lg:gap-x-8">
            {SMALL_PRIZES.map((prize) => (
              <div key={prize} className="flex flex-col">
                <dt className="text-xs text-soft lg:text-sm">{t(`prizes.${prize}`)}</dt>
                <dd className="mt-auto pt-1 numerals text-[clamp(1.5rem,7.4vw,3rem)] whitespace-nowrap">
                  {draw?.prizes[prize]?.join(" ") ?? "–"}
                </dd>
              </div>
            ))}
          </dl>

          {draw && (
            <div className="mt-6 flex flex-wrap gap-2 lg:mt-10">
              <Link href={`/draws/${day}`} className="button-primary">
                {t("drawDay.allPrizes")}
              </Link>
              <Link href="/draws" className="button-quiet">
                {t("drawDay.check")}
              </Link>
            </div>
          )}
        </div>
      </div>

      {forecast && (
        <aside className="ticket-stub p-4 pt-6 lg:p-8">
          <h2 className="text-xl lg:text-2xl">{t("drawDay.forecastTitle")}</h2>
          <Verdict entries={entries} />
          <dl className="mt-4 divide-y divide-rule">
            {TARGETS_BY_CHANCE.map((prize) => (
              <ForecastRow
                key={prize}
                prize={prize}
                picks={forecast.picks.consensus?.[prize] ?? []}
                entry={entries[prize]}
              />
            ))}
          </dl>
          <p className="mt-4 text-sm font-semibold">
            {t("drawDay.sealed", { date: formatDay(forecast.published_at.slice(0, 10), locale) })}
          </p>
          <p className="mt-1 text-xs break-all text-soft">
            {t("forecast.seal")}: {forecast.seal}
          </p>
          <Link
            href="/method#seal"
            className="inline-flex min-h-11 items-center text-xs underline underline-offset-4"
          >
            {t("forecast.sealHelp")}
          </Link>
        </aside>
      )}
    </article>
  );
}

/** Never a hit without what blind luck does: one lucky draw proves nothing. */
function Verdict({ entries }: { entries: Entries }) {
  const t = useTranslations();
  const locale = useLocale();
  if (Object.keys(entries).length === 0) return null;
  const hits = hitsOf(entries);
  return (
    <>
      <p className="mt-2 text-lg font-semibold">
        {hits.length > 0
          ? t("drawDay.hit", { prizes: hits.map((prize) => t(`prizes.${prize}`)).join(", ") })
          : t("drawDay.miss")}
      </p>
      <p className="mt-1 text-sm text-soft">
        {t("drawDay.luck", {
          chance: formatNumber(chanceOfAnyHit(entries), locale, {
            style: "percent",
            maximumFractionDigits: 0,
          }),
        })}
      </p>
    </>
  );
}

interface ForecastRowProps {
  prize: Target;
  picks: readonly string[];
  entry?: HistoryEntry;
}

function ForecastRow({ prize, picks, entry }: ForecastRowProps) {
  const t = useTranslations();
  return (
    <div className="py-3">
      <dt className="flex min-h-6 items-center justify-between gap-3 text-sm text-soft">
        {t(`prizes.${prize}`)}
        {entry && <OutcomeBadge outcome={entry.outcome} />}
      </dt>
      <dd className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        {picks.map((pick) =>
          entry?.winners.includes(pick) ? (
            <mark key={pick} className="rounded-lg bg-day px-2 py-1 text-on-day">
              <Digits value={pick} className="text-2xl" />
            </mark>
          ) : (
            <span key={pick} className="tabular-nums">
              {pick}
            </span>
          ),
        )}
      </dd>
    </div>
  );
}
