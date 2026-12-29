import { describe, expect, it } from "vitest";
import { bulge, rosette } from "@/shared/lib/guilloche";

const even = Array<number>(10).fill(0.1);

describe("guilloche", () => {
  it("is a perfect rosette when every digit is equally likely", () => {
    for (let digit = 0; digit < 10; digit++) {
      expect(bulge(even, (digit / 10) * 2 * Math.PI)).toBeCloseTo(0);
    }
  });

  it("bulges towards a likely digit", () => {
    const leaning = even.map((share, digit) => (digit === 3 ? share + 0.009 : share - 0.001));
    expect(bulge(leaning, (3 / 10) * 2 * Math.PI)).toBeGreaterThan(0);
    expect(bulge(leaning, (8 / 10) * 2 * Math.PI)).toBeLessThan(0);
  });

  it("stays within its frame even for a certain digit", () => {
    const certain = even.map((_, digit) => (digit === 0 ? 1 : 0));
    const coordinates =
      rosette(certain, { radius: 100 })
        .join(" ")
        .match(/-?\d+\.\d/g) ?? [];
    expect(Math.max(...coordinates.map((value) => Math.abs(Number(value))))).toBeLessThan(130);
  });
});
