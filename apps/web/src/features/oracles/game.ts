import type { Reading } from "./domain/reading";
import type { Meanings } from "./meanings";

/** What every game on the oracle's table gets. */
export interface GameProps {
  /** The main forecast for the first prize. It fills the places that the signs leave open. */
  forecast: string;
  /** The day of the draw that the number is for. */
  draw: string;
  /** Nobody born after this day may play. */
  latestBirthday: string;
  meanings: Meanings;
  /** Tells the finished number, or null as soon as a new game starts. */
  onReading: (reading: Reading | null) => void;
}
