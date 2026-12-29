"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { call } from "@/shared/api/client";
import {
  MODELS,
  TARGETS_BY_CHANCE,
  type HistoryEntry,
  type Model,
  type ModelHistory,
  type Target,
} from "@/shared/api/types";
import { formatDay, formatNumber } from "@/shared/lib/dates";
import { Choice } from "@/shared/ui/Choice";
import { runningScore } from "./luck";
import { RingChart } from "./RingChart";
import { RunningChart } from "./RunningChart";

const REPLAY_MS = 14_000;
const LISTED_HITS = 12;

interface HistoryExplorerProps {
  initial: ModelHistory;
  nextDraw: string;
}

/** Shows when each model was right, and lets the visitor replay all the years. */
export function HistoryExplorer({ initial, nextDraw }: HistoryExplorerProps) {
  const t = useTranslations();
  const locale = useLocale();
  const [history, setHistory] = useState(initial);
  const [model, setModel] = useState<Model>("consensus");
  const [target, setTarget] = useState<Target>("last2");
  const [status, setStatus] = useState<"ready" | "loading" | "failed">("ready");
  const pending = useRef<AbortController>(null);

  const entries = history.entries;
  const last = entries.length - 1;
  const [shown, setShown] = useState(last);
  const [selected, setSelected] = useState(() => lastHit(entries));
  const [playing, setPlaying] = useState(false);
  const running = useMemo(() => runningScore(entries), [entries]);
  const entry = entries[selected];

  const load = async (nextModel: Model, nextTarget: Target) => {
    setModel(nextModel);
    setTarget(nextTarget);
    setPlaying(false);
    setStatus("loading");
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const loaded = await call<ModelHistory>(`/models/${nextModel}/history/${nextTarget}`, {
        signal: controller.signal,
      });
      setHistory(loaded);
      setShown(loaded.entries.length - 1);
      setSelected(lastHit(loaded.entries));
      setStatus("ready");
    } catch {
      if (!controller.signal.aborted) setStatus("failed");
    }
  };

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const index = Math.min(last, Math.floor(((now - start) / REPLAY_MS) * last));
      setShown(index);
      setSelected(index);
      if (index < last) frame = requestAnimationFrame(step);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, last]);

  const travel = (index: number) => {
    setPlaying(false);
    setShown(index);
    setSelected(index);
  };

  const day = (value: string) =>
    formatDay(value, locale, { day: "numeric", month: "short", year: "numeric" });
  const { simulated, live } = history;
  const simulatedUntil = entries.findLast(({ origin }) => origin === "simulated")?.held_on;
  const hits = entries.filter(({ outcome }) => outcome === "hit").reverse();

  return (
    <div
      className="ticket grid gap-6 p-4 max-lg:-mx-4 max-lg:rounded-none lg:grid-cols-[3fr_2fr] lg:grid-rows-[auto_1fr] lg:gap-8 lg:p-8"
      aria-busy={status === "loading"}
    >
      <div className="min-w-0 space-y-4 [--bleed:1rem] lg:col-start-2 lg:space-y-7">
        <Choice
          legend={t("history.prize")}
          value={target}
          onChange={(value) => load(model, value)}
          options={TARGETS_BY_CHANCE.map((value) => ({ value, label: t(`prizes.${value}`) }))}
        />
        <Choice
          legend={t("history.model")}
          value={model}
          onChange={(value) => load(value, target)}
          options={MODELS.map((value) => ({ value, label: t(`models.${value}.name`) }))}
        />
      </div>

      <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <RingChart
          entries={entries}
          nextDraw={nextDraw}
          shown={shown}
          selected={selected}
          onSelect={setSelected}
          label={t("history.score", { hits: simulated.hits, draws: simulated.draws })}
        >
          {entry && (
            <>
              <p className="text-xs text-soft sm:text-sm">{day(entry.held_on)}</p>
              <p className="my-1 numerals text-3xl sm:my-2 sm:text-5xl">
                {entry.winners.join(" ")}
              </p>
              <p
                className={`rounded-full px-3 text-sm font-semibold ${
                  entry.outcome === "hit"
                    ? "bg-day text-on-day"
                    : entry.outcome === "close"
                      ? "border-[1.5px] border-day"
                      : "text-soft"
                }`}
              >
                {t(`history.${entry.outcome}`)}
              </p>
            </>
          )}
        </RingChart>
        {entry && (
          <p className="mt-2 text-center text-sm text-soft tabular-nums">
            {t("history.picks")}: {entry.picks.join(", ")}
          </p>
        )}
        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            className="button-primary shrink-0"
            onClick={() => setPlaying((value) => !value)}
          >
            {playing ? t("history.pause") : t("history.play")}
          </button>
          <input
            type="range"
            min={0}
            max={last}
            value={shown}
            aria-label={t("history.timeline")}
            aria-valuetext={entry && `${day(entry.held_on)}, ${t(`history.${entry.outcome}`)}`}
            onChange={(event) => travel(Number(event.target.value))}
            className="h-11 w-full accent-day"
          />
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <li className="flex items-center gap-2">
            <span className="size-3 rounded-full bg-day" />
            {t("history.hit")}
          </li>
          <li className="flex items-center gap-2">
            <span className="size-2.5 rounded-full border-2 border-day" />
            {t("history.close")}
          </li>
          <li className="flex items-center gap-2">
            <span className="size-1 rounded-full bg-soft" />
            {t("history.miss")}
          </li>
        </ul>
        <p className="mt-2 text-sm text-soft">{t("history.closeHelp")}</p>
      </div>

      <div className="min-w-0 space-y-7 lg:col-start-2">
        <div aria-live="polite">
          {status === "loading" && <p className="text-soft">{t("history.loading")}</p>}
          {status === "failed" && <p className="font-semibold">{t("history.failed")}</p>}
          {status === "ready" && (
            <>
              <p className="font-display text-2xl">
                {t("history.score", { hits: simulated.hits, draws: simulated.draws })}
              </p>
              <p className="text-soft">
                {t("history.expected", {
                  expected: formatNumber(simulated.expected_hits, locale, {
                    maximumSignificantDigits: 2,
                  }),
                })}
              </p>
            </>
          )}
        </div>
        <RunningChart points={running} shown={shown} selected={selected} onSelect={setSelected} />
        {simulatedUntil && (
          <p className="text-sm text-soft">
            {t("history.honesty", {
              date: day(simulatedUntil),
              hits: live.hits,
              draws: live.draws,
            })}
          </p>
        )}
        <details>
          <summary className="min-h-11 py-2 font-semibold">{t("history.table")}</summary>
          {hits.length === 0 ? (
            <p>{t("history.noHits")}</p>
          ) : (
            <div
              className="max-h-96 overflow-y-auto"
              tabIndex={hits.length > LISTED_HITS ? 0 : undefined}
            >
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="text-soft">
                  <tr>
                    <th className="py-1 font-semibold">{t("history.date")}</th>
                    <th className="py-1 font-semibold">{t("history.drawn")}</th>
                    <th className="py-1 font-semibold">{t("history.picks")}</th>
                  </tr>
                </thead>
                <tbody>
                  {hits.map((hit) => (
                    <tr key={hit.held_on} className="border-t border-rule">
                      <td className="py-1.5 pr-2">
                        {day(hit.held_on)}
                        {hit.origin === "live" && `, ${t("history.live")}`}
                      </td>
                      <td className="py-1.5 pr-2 font-semibold">{hit.winners.join(", ")}</td>
                      <td className="py-1.5">{hit.picks.join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
      </div>
    </div>
  );
}

/** A page opens on the latest success, which is the more telling place to start. */
function lastHit(entries: readonly HistoryEntry[]): number {
  const index = entries.findLastIndex(({ outcome }) => outcome === "hit");
  return index === -1 ? entries.length - 1 : index;
}
