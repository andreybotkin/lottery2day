import type { Locale } from "@/shared/i18n/routing";

/** Thai pages use the Buddhist era, as every Thai lottery ticket does. */
const TAGS: Record<Locale, string> = { en: "en-GB", th: "th-TH-u-ca-buddhist" };

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

export function formatDay(
  day: string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  return new Intl.DateTimeFormat(TAGS[locale], { timeZone: "UTC", ...options }).format(asDate(day));
}

export const formatNumber = (
  value: number,
  locale: Locale,
  options?: Intl.NumberFormatOptions,
): string => new Intl.NumberFormat(locale === "th" ? "th-TH" : TAGS[locale], options).format(value);

/** 0 for Sunday to 6 for Saturday. */
export const weekday = (day: string) => asDate(day).getUTCDay();

/** Position within the year from 0 to 1. */
export function yearFraction(day: string): number {
  const date = asDate(day);
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const end = Date.UTC(date.getUTCFullYear() + 1, 0, 1);
  return (date.getTime() - start) / (end - start);
}

/** Results are broadcast from 14:30 in Bangkok. */
export const broadcastTime = (day: string) => new Date(`${day}T14:30:00+07:00`);

/** The minimum age for buying a lottery ticket in Thailand. The engine checks it as well. */
const ADULT_AGE = 20;

/** The latest day of birth, as YYYY-MM-DD, of somebody who may play today. */
export function latestAdultBirthday(today: Date): string {
  const day = new Date(today);
  day.setUTCFullYear(day.getUTCFullYear() - ADULT_AGE);
  return day.toISOString().slice(0, 10);
}
