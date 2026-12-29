import { describe, expect, it } from "vitest";
import { createShakeMeter, STROKES_TO_FALL, type Vector } from "@/features/oracles/shake";

const GRAVITY = 9.8;

/** Feeds readings to a new meter and returns the highest count it reached. */
function peak(seconds: number, force: (second: number) => Vector, rate = 60) {
  const measure = createShakeMeter();
  let highest = 0;
  for (let index = 0; index < seconds * rate; index++) {
    const [x, y, z] = force(index / rate);
    highest = Math.max(highest, measure([x, y, z + GRAVITY], (index / rate) * 1000));
  }
  return highest;
}

const swing = (strength: number, hertz: number) => (second: number) =>
  [strength * Math.sin(2 * Math.PI * hertz * second), 0, 0] as const;

describe("shake meter", () => {
  it.each([20, 60, 100])("notices a shake at %i readings per second", (rate) => {
    expect(peak(2, swing(22, 3), rate)).toBeGreaterThanOrEqual(STROKES_TO_FALL);
  });

  it("ignores a phone at rest and a walk", () => {
    expect(peak(10, () => [0, 0, 0])).toBe(0);
    expect(peak(10, swing(5, 2))).toBe(0);
  });

  it("does not take a jolt for a shake", () => {
    const jolt = (second: number): Vector => [second > 1 && second < 1.1 ? 40 : 0, 0, 0];
    expect(peak(3, jolt)).toBeLessThan(STROKES_TO_FALL / 2);
  });

  it("starts again after a pause", () => {
    const shake = swing(22, 3);
    const interrupted = (second: number): Vector => (second % 2 < 0.8 ? shake(second) : [0, 0, 0]);
    expect(peak(10, interrupted)).toBeLessThan(STROKES_TO_FALL);
  });
});
