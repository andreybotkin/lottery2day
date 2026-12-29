/** The days of all draws, the latest first, and of the next one. */
export interface Calendar {
  dates: readonly string[];
  next: string;
}

/** Tells an assistant why there is nothing for a day, and which day to ask for instead. */
export function noDrawOn(day: string, { dates, next }: Calendar): string {
  const [latest, oldest] = [dates[0], dates.at(-1)];
  if (!latest || !oldest) return "The archive is empty.";
  if (day > latest) {
    return `There is no result for ${day}. The latest draw was on ${latest}, and the next one is planned for ${next}.`;
  }
  if (day < oldest) {
    return `The archive has nothing for ${day}. It begins with the draw of ${oldest}.`;
  }
  const before = dates.find((date) => date < day);
  return `There was no draw on ${day}. The draw before it was on ${before}.`;
}

/** Every forecast needs draws to learn from, so the first draws of the archive have none. */
export const noForecastFor = (day: string, first: string | undefined) =>
  first && day < first
    ? `There is no forecast for ${day}. The first one is for the draw of ${first}.`
    : `There is no forecast for ${day}.`;

export const notYetForecast = (day: string, { next }: Calendar) =>
  `There is no forecast for ${day} yet. The next draw is planned for ${next}, and only that one has a forecast.`;
