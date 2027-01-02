"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { broadcastTime } from "@/shared/lib/dates";
import { KeepCurrent } from "@/shared/ui/KeepCurrent";

const UNITS = [
  ["days", 86_400],
  ["hours", 3_600],
  ["minutes", 60],
  ["seconds", 1],
] as const;

/** Counts down to the draw. Once it has begun, the page looks for the result by itself. */
export function Countdown({ day }: { day: string }) {
  const t = useTranslations("forecast");
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const start = setTimeout(tick);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, []);

  const left = now === null ? null : Math.floor((broadcastTime(day).getTime() - now) / 1000);
  const begun = left !== null && left <= 0;

  if (begun) {
    return (
      <p className="font-semibold">
        <KeepCurrent />
        {t("drawNow")}
      </p>
    );
  }
  return (
    <div role="timer">
      <p className="text-sm text-soft">{t("countdown")}</p>
      <dl className="mt-1 grid grid-cols-4 gap-2 lg:mt-2 lg:flex lg:gap-5">
        {UNITS.map(([unit, size], index) => {
          const larger = UNITS[index - 1]?.[1];
          const value = left === null ? null : Math.floor((larger ? left % larger : left) / size);
          return (
            <div key={unit} className="flex flex-col-reverse">
              <dt className="text-xs text-soft">{t(unit, { count: value ?? 0 })}</dt>
              <dd className="numerals text-3xl tabular-nums">
                {value === null ? "–" : String(value).padStart(2, "0")}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
