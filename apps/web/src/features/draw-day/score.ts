import { TARGETS_BY_CHANCE, type HistoryEntry, type Target } from "@/shared/api/types";

export type Entries = Partial<Record<Target, HistoryEntry>>;

export const hitsOf = (entries: Entries): Target[] =>
  TARGETS_BY_CHANCE.filter((prize) => entries[prize]?.outcome === "hit");

/** How often blind guesses, as many as ours, hit at least one prize. The prizes are drawn apart. */
export const chanceOfAnyHit = (entries: Entries): number =>
  1 - Object.values(entries).reduce((allMiss, { chance }) => allMiss * (1 - chance), 1);
