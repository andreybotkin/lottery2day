"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type CSSProperties } from "react";
import { EditionLink } from "@/features/archive/EditionLink";
import { MODELS, type Edition, type Forecast, type Model } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { formatDay } from "@/shared/lib/dates";
import { Choice } from "@/shared/ui/Choice";
import { Digits } from "@/shared/ui/Digits";
import { Rosette, Waves } from "@/shared/ui/Rosette";
import { Countdown } from "./Countdown";
import { DigitWeights } from "./DigitWeights";

const SMALL_PRIZES = ["last2", "last3", "front3"] as const;

type DigitKey = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

interface ForecastTicketProps {
  forecast: Forecast;
  /** The version that made it, unless the page is about that version anyway. */
  author?: Edition;
  heading?: "h1" | "h2";
}

/**
 * The sealed forecast, printed in the style of a lottery ticket.
 *
 * Laid out for a phone first: the number, the countdown and the smaller prizes fit on one screen.
 */
export function ForecastTicket({ forecast, author, heading: Heading = "h1" }: ForecastTicketProps) {
  const t = useTranslations();
  const locale = useLocale();
  const [model, setModel] = useState<Model>("consensus");
  const [position, setPosition] = useState<number | null>(null);

  const picks = forecast.picks[model];
  const [main = "", ...alternatives] = picks?.first ?? [];
  // Only the main forecast publishes its weights, so only it has an engraving of its own.
  const weights = model === "consensus" ? forecast.consensus.first : undefined;
  const shownWeights = weights?.[position ?? 0];

  return (
    <article className="ticket max-lg:-mx-4 max-lg:rounded-none lg:grid lg:grid-cols-[1fr_21rem] lg:overflow-hidden">
      <div className="relative overflow-hidden p-4 lg:p-8">
        <Waves />
        <div className="relative">
          <div className="flex-wrap items-baseline justify-between gap-x-6 lg:flex">
            <Heading className="text-[clamp(1.2rem,5.7vw,2.25rem)] lg:text-4xl">
              {t("forecast.title", { date: formatDay(forecast.target_date, locale) })}
            </Heading>
            <p className="text-sm text-soft">{t("forecast.lottery")}</p>
          </div>

          <ol className="mt-4 grid grid-cols-6 lg:mt-8 lg:gap-3" aria-label={main}>
            {[...main].map((digit, index) => {
              const face = (
                <>
                  <Rosette
                    key={weights ? "own" : "plain"}
                    probabilities={weights?.[index]}
                    order={index}
                    className="engraving-press absolute inset-x-0 top-0 aspect-square w-full scale-125"
                  />
                  <span className="relative grid aspect-square place-items-center">
                    <span
                      key={main}
                      className="roll numerals text-[clamp(3rem,14.5vw,6.5rem)]"
                      style={{ "--order": index } as CSSProperties}
                    >
                      {digit}
                    </span>
                  </span>
                  <span className="relative block text-xs text-soft lg:text-sm">
                    {t(`digits.${digit as DigitKey}`)}
                  </span>
                </>
              );
              return (
                <li key={index} className="text-center">
                  {weights ? (
                    <button
                      type="button"
                      aria-pressed={index === position}
                      aria-label={t("forecast.position", { position: index + 1, digit })}
                      onClick={() => setPosition(index)}
                      className="relative w-full rounded-xl pb-2 aria-pressed:text-day"
                    >
                      {face}
                    </button>
                  ) : (
                    <div className="relative pb-2">{face}</div>
                  )}
                </li>
              );
            })}
          </ol>

          {shownWeights ? (
            <>
              <p
                className={`text-center text-sm text-soft lg:hidden ${position === null ? "" : "hidden"}`}
              >
                {t("forecast.tapDigit")}
              </p>
              <div
                className={`mt-3 rounded-xl bg-paper/85 lg:mt-6 lg:p-4 ${position === null ? "max-lg:hidden" : ""}`}
              >
                <DigitWeights position={(position ?? 0) + 1} weights={shownWeights} />
                <p className="mt-3 text-sm text-soft">{t("forecast.engraving")}</p>
              </div>
            </>
          ) : (
            <p className="mt-2 max-w-[60ch] lg:mt-6 lg:min-h-52 lg:text-lg">
              {t(`models.${model}.idea`)}
            </p>
          )}

          <div className="mt-4 [--bleed:1rem] lg:mt-6">
            <Choice
              legend={t("forecast.model")}
              value={model}
              onChange={setModel}
              options={MODELS.map((value) => ({ value, label: t(`models.${value}.name`) }))}
            />
          </div>
        </div>
      </div>

      <aside className="ticket-stub flex flex-col gap-5 p-4 pt-6 lg:gap-7 lg:p-8">
        <Countdown day={forecast.target_date} />
        <dl className="grid grid-cols-3 gap-x-3 gap-y-5 lg:grid-cols-1">
          {SMALL_PRIZES.map((target) => {
            const [first = "", ...others] = picks?.[target] ?? [];
            return (
              <div key={target} className="flex flex-col">
                <dt className="mb-1 text-xs text-soft lg:text-sm">{t(`prizes.${target}`)}</dt>
                <dd className="mt-auto">
                  <Digits value={first} className="text-3xl" />
                  <span className="mt-1 block text-xs tabular-nums lg:text-sm">
                    {others.join(", ")}
                  </span>
                </dd>
              </div>
            );
          })}
          <div className="col-span-3 lg:order-first lg:col-span-1">
            <dt className="text-xs text-soft lg:text-sm">
              {t("prizes.first")}, {t("forecast.morePicks").toLocaleLowerCase(locale)}
            </dt>
            <dd className="mt-1 tabular-nums">{alternatives.join(", ")}</dd>
          </div>
        </dl>
        <div className="mt-auto text-sm">
          {author && (
            <p>
              {t("archive.madeBy")} <EditionLink edition={author} />
            </p>
          )}
          <p className="font-semibold">
            {t("forecast.sealed", {
              date: formatDay(forecast.published_at.slice(0, 10), locale),
            })}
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
        </div>
      </aside>
    </article>
  );
}
