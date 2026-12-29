/** Gives a number from 0 up to, but not including, 1. */
export type Random = () => number;

export const chance: Random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/** Same text, same sequence. FNV-1a turns the text into a start, Mulberry32 goes on from there. */
export function seeded(text: string): Random {
  let state = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    state = Math.imul(state ^ byte, 0x01000193);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** A whole number from 0 up to, but not including, `limit`. */
export const below = (limit: number, random: Random) => Math.floor(random() * limit);

/** The index of one of the `weights`, each as likely as it is heavy. */
export function pick(weights: readonly number[], random: Random): number {
  let rest = random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => (rest -= weight) < 0);
  return index === -1 ? weights.length - 1 : index;
}
