/** Numbers that look random but repeat for the same seed. */
export function randomFrom(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
