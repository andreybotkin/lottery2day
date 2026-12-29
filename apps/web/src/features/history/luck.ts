import type { HistoryEntry } from "@/shared/api/types";

export interface RunningPoint {
  hits: number;
  expected: number;
  /** Half the width of the interval that contains blind luck 95% of the time. */
  spread: number;
}

/** Hits up to every draw next to what blind luck would have scored by then. */
export function runningScore(entries: readonly Pick<HistoryEntry, "outcome" | "chance">[]) {
  let hits = 0;
  let expected = 0;
  let variance = 0;
  return entries.map(({ outcome, chance }): RunningPoint => {
    if (outcome === "hit") hits += 1;
    expected += chance;
    variance += chance * (1 - chance);
    return { hits, expected, spread: 1.96 * Math.sqrt(variance) };
  });
}
