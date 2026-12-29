import { describe, expect, it } from "vitest";
import { runningScore } from "@/features/history/luck";
import { layOutRings, nearest } from "@/features/history/rings";

describe("running score", () => {
  it("counts hits next to what blind luck expects", () => {
    const score = runningScore([
      { outcome: "hit", chance: 0.05 },
      { outcome: "close", chance: 0.05 },
      { outcome: "miss", chance: 0.05 },
    ]);
    expect(score.map(({ hits }) => hits)).toEqual([1, 1, 1]);
    expect(score.at(-1)?.expected).toBeCloseTo(0.15);
    expect(score.at(-1)?.spread).toBeCloseTo(1.96 * Math.sqrt(3 * 0.05 * 0.95));
  });
});

describe("rings", () => {
  const rings = layOutRings("1996-01-16", "2027-01-02");

  it("draws one ring per year, the latest outermost", () => {
    expect(rings.years).toHaveLength(32);
    expect(rings.radiusOf(2027)).toBeGreaterThan(rings.radiusOf(1996));
    expect(rings.radiusOf(2027)).toBeLessThan(1);
  });

  it("starts the year at the top and runs clockwise", () => {
    const january = rings.place("2020-01-01");
    expect(january.x).toBeCloseTo(0);
    expect(january.y).toBeLessThan(0);
    expect(rings.place("2020-04-01").x).toBeGreaterThan(0);
  });

  it("finds the nearest mark within reach only", () => {
    const marks = [rings.place("2020-01-01"), rings.place("2020-07-01")];
    expect(nearest(marks, marks[1]!, 0.05)).toBe(1);
    expect(nearest(marks, { x: 0, y: 0 }, 0.05)).toBeNull();
  });
});
