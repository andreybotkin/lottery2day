"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { call } from "@/shared/api/client";
import type { WinningNumbers } from "@/shared/api/types";
import { formatDay } from "@/shared/lib/dates";
import { winsOf, type Win } from "./wins";

interface Result {
  number: string;
  wins: readonly Win[];
  draws: number;
}

/** Loads all winning numbers and compares them here, so the visitor's number is not sent. */
export function NumberChecker() {
  const t = useTranslations();
  const locale = useLocale();
  const [number, setNumber] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);

  const check = async (event: FormEvent) => {
    event.preventDefault();
    setFailed(false);
    try {
      const draws = await call<WinningNumbers[]>("/winning-numbers");
      setResult({ number, wins: winsOf(number, draws), draws: draws.length });
    } catch {
      setResult(null);
      setFailed(true);
    }
  };

  return (
    <section>
      <h2 className="text-3xl">{t("draws.check")}</h2>
      <form onSubmit={check} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="max-lg:w-full">
          <span className="text-sm text-soft">{t("draws.checkLabel")}</span>
          <input
            value={number}
            onChange={(event) => setNumber(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            pattern="[0-9]{6}"
            required
            autoComplete="off"
            className="mt-1 block field w-full py-2 numerals text-4xl lg:w-56"
          />
        </label>
        <button type="submit" className="button-primary max-lg:w-full lg:mb-1">
          {t("draws.checkButton")}
        </button>
      </form>
      <div aria-live="polite" className="mt-4">
        {failed && <p>{t("draws.failed")}</p>}
        {result && (
          <>
            <p className="text-lg font-semibold">
              {result.wins.length > 0
                ? t("draws.won", {
                    number: result.number,
                    count: result.wins.length,
                    draws: result.draws,
                  })
                : t("draws.never", { number: result.number, draws: result.draws })}
            </p>
            <ul className="mt-2 max-h-72 max-w-xl divide-y divide-rule overflow-y-auto">
              {result.wins.map((win) => (
                <li key={win.heldOn} className="flex flex-wrap justify-between gap-x-6 py-2">
                  <span>{formatDay(win.heldOn, locale)}</span>
                  <span className="font-semibold">
                    {win.prizes.map((prize) => t(`prizes.${prize}`)).join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <p className="mt-3 text-sm text-soft">{t("draws.official")}</p>
    </section>
  );
}
