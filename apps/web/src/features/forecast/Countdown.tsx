"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "@/shared/i18n/navigation";
import { broadcastTime } from "@/shared/lib/dates";

const UNITS = [
  ["days", 86_400],
  ["hours", 3_600],
  ["minutes", 60],
  ["seconds", 1],
] as const;

const REFRESH_MS = 60_000;

/** Counts down to the draw. Once it has begun, asks every minute for the result and new forecast. */
export function Countdown({ day }: { day: string }) {
  const t = useTranslations("forecast");
  const router = useRouter();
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

  useEffect(() => {
    if (!begun) return;
    const timer = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [begun, router]);

  if (begun) return <p className="font-semibold">{t("drawNow")}</p>;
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
