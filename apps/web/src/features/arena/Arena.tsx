"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, call } from "@/shared/api/client";
import type { Model, Profile, Standing } from "@/shared/api/types";
import { formatDay, formatNumber } from "@/shared/lib/dates";
import { policyLinks } from "@/shared/ui/Policy";
import { DeleteProfile } from "./DeleteProfile";
import { forgetPlayer, storedToken, tokenOrNewPlayer, useHasPlayer } from "./session";

const BADGES = ["first_points", "lucky_tail", "three_digits", "machine_beater"] as const;

interface ArenaProps {
  nextDraw: string;
  initialStandings: readonly Standing[];
  suggestion: string;
  origin: string;
}

export function Arena({ nextDraw, initialStandings, suggestion, origin }: ArenaProps) {
  const t = useTranslations();
  const locale = useLocale();
  const hasPlayer = useHasPlayer();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [standings, setStandings] = useState(initialStandings);
  const [number, setNumber] = useState(suggestion);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const token = storedToken();
    const [me, table] = await Promise.all([
      token ? call<Profile>("/arena/me", { token }) : null,
      call<Standing[]>("/arena/standings"),
    ]);
    setProfile(me);
    setStandings(table);
  }, []);

  useEffect(() => {
    if (!storedToken()) return;
    let active = true;
    call<Profile>("/arena/me", { token: storedToken() ?? undefined }).then(
      (me) => active && setProfile(me),
      (error) => {
        if (error instanceof ApiError && error.status === 401) forgetPlayer();
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const enter = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const token = await tokenOrNewPlayer();
      const from = number === suggestion ? origin : "manual";
      await call("/arena/entries", { token, body: { number, origin: from } });
      setMessage(t("arena.entered", { number, date: formatDay(nextDraw, locale) }));
      setNumber("");
      await refresh();
    } catch (error) {
      const refused = error instanceof ApiError && error.status === 409;
      setMessage(refused ? t("arena.refused") : t("arena.failed"));
    } finally {
      setBusy(false);
    }
  };

  const afterDeletion = async () => {
    setProfile(null);
    setMessage(t("arena.delete.done"));
    await refresh();
  };

  const nameOf = ({ player }: Standing) =>
    player.kind === "machine" ? t(`models.${player.handle as Model}.name`) : player.handle;

  return (
    <div className="space-y-12">
      <div className="ticket grid overflow-hidden max-lg:-mx-4 max-lg:rounded-none lg:grid-cols-[1fr_21rem]">
        <div className="p-4 lg:p-8">
          <form onSubmit={enter} className="flex flex-wrap items-end gap-3">
            <label className="max-lg:w-full">
              <span className="font-semibold">{t("arena.number")}</span>
              <input
                value={number}
                onChange={(event) => setNumber(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                pattern="[0-9]{6}"
                required
                autoComplete="off"
                className="mt-2 block field w-full py-3 numerals text-5xl lg:w-64"
              />
            </label>
            {hasPlayer === false && (
              <label className="flex w-full max-w-[60ch] items-start gap-3 text-sm">
                <input type="checkbox" required className="mt-0.5 size-6 shrink-0 accent-day" />
                <span>{t.rich("arena.confirm", policyLinks)}</span>
              </label>
            )}
            <button
              type="submit"
              className="button-primary max-lg:w-full lg:mb-1.5"
              disabled={busy}
            >
              {t("arena.enter")}
            </button>
          </form>
          <p aria-live="polite" className="mt-3 min-h-6 font-semibold">
            {message}
          </p>
          <h2 className="mt-6 text-2xl">{t("arena.yours")}</h2>
          {profile?.entries.length ? (
            <ul className="mt-3 divide-y divide-rule">
              {profile.entries.map((entry) => (
                <li
                  key={entry.target_date + entry.number}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 py-2"
                >
                  <span className="numerals text-2xl">{entry.number}</span>
                  <span className="text-soft">{formatDay(entry.target_date, locale)}</span>
                  <span className="ml-auto">
                    {entry.points === null
                      ? t("arena.waiting")
                      : t("arena.points", { count: entry.points })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-soft">{t("arena.empty")}</p>
          )}
          <p className="mt-6 max-w-[65ch] text-sm text-soft">{t("arena.rules")}</p>
        </div>

        <aside className="ticket-stub p-4 pt-6 lg:p-8">
          {profile && (
            <div className="mb-8">
              <p className="font-semibold">{profile.player.handle}</p>
              <p className="font-display text-3xl">{t("arena.level", { level: profile.level })}</p>
              <div className="mt-2 h-2 rounded-full bg-rule">
                <div
                  className="h-full rounded-full bg-day"
                  style={{ width: `${Math.min(100, (profile.xp / profile.next_level_xp) * 100)}%` }}
                />
              </div>
              <p className="text-sm text-soft">
                {t("arena.xp", { xp: profile.xp, next: profile.next_level_xp })}
              </p>
              <DeleteProfile onDeleted={afterDeletion} />
            </div>
          )}
          <h2 className="text-xl">{t("arena.achievements")}</h2>
          <ul className="mt-3 space-y-2">
            {BADGES.map((badge) => {
              const earned = profile?.achievements.includes(badge) ?? false;
              return (
                <li key={badge} className={`flex items-center gap-3 ${earned ? "" : "text-soft"}`}>
                  <Stamp earned={earned} />
                  {t(`arena.badges.${badge}`)}
                </li>
              );
            })}
          </ul>
        </aside>
      </div>

      <section>
        <h2 className="text-3xl">{t("arena.standings")}</h2>
        <table className="mt-4 w-full text-left tabular-nums">
          <thead className="text-sm text-soft">
            <tr>
              <th className="py-2 font-semibold">{t("arena.player")}</th>
              <th className="py-2 text-right font-semibold">{t("arena.numbers")}</th>
              <th className="py-2 text-right font-semibold">{t("arena.score")}</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((standing) => {
              const mine = standing.player.id === profile?.player.id;
              return (
                <tr
                  key={standing.player.id}
                  className={`border-t border-rule ${mine ? "bg-paper" : ""}`}
                >
                  <th scope="row" className="py-3 pr-4 font-semibold">
                    {nameOf(standing)}
                    <span className="ml-3 text-sm font-normal text-soft">
                      {mine && t("arena.you")}
                      {standing.player.kind === "machine" && t("arena.machine")}
                    </span>
                  </th>
                  <td className="py-3 text-right">{formatNumber(standing.entries, locale)}</td>
                  <td className="py-3 text-right font-semibold">
                    {formatNumber(standing.points, locale)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

/** A rubber stamp: solid once earned, a dashed outline before. */
function Stamp({ earned }: { earned: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-7 shrink-0">
      <circle
        cx={12}
        cy={12}
        r={10}
        strokeWidth={1.5}
        strokeDasharray={earned ? undefined : "3 3"}
        className={earned ? "fill-day stroke-day" : "fill-none stroke-engraving"}
      />
      {earned && <path d="M7.5 12.5l3 3 6-7" className="fill-none stroke-on-day" strokeWidth={2} />}
    </svg>
  );
}
