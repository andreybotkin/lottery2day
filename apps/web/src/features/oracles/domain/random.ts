/** Gives a number from 0 up to, but not including, 1. */
export type Random = () => number;

export const chance: Random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/** A whole number from 0 up to, but not including, `limit`. */
export const below = (limit: number, random: Random) => Math.floor(random() * limit);
