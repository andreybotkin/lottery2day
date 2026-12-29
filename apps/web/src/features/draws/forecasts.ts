import "server-only";
import { getHistory } from "@/shared/api/server";
import { TARGETS, type HistoryEntry, type Target } from "@/shared/api/types";

/** What the main forecast had said about one draw, by prize. */
export async function getForecastsOf(
  heldOn: string,
): Promise<Partial<Record<Target, HistoryEntry>>> {
  const histories = await Promise.all(TARGETS.map((target) => getHistory("consensus", target)));
  return Object.fromEntries(
    histories.flatMap(({ prize, entries }) => {
      const entry = entries.findLast(({ held_on }) => held_on === heldOn);
      return entry ? [[prize, entry]] : [];
    }),
  );
}
