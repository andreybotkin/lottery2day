import { broadcastTime } from "@/shared/lib/dates";

const BANGKOK_OFFSET_MS = 7 * 3_600_000;

/** Today in Thailand, as YYYY-MM-DD. */
export const bangkokDay = (now: Date) =>
  new Date(now.getTime() + BANGKOK_OFFSET_MS).toISOString().slice(0, 10);

/**
 * The draw whose result opens the home page: from the broadcast until the end of the day, or for as
 * long as the result is missing. Before the broadcast there is nothing to tell but the forecast.
 */
export function drawOfTheDay(now: Date, nextDraw: string, latestDraw?: string): string | null {
  if (now >= broadcastTime(nextDraw)) return nextDraw;
  return latestDraw === bangkokDay(now) ? latestDraw : null;
}
