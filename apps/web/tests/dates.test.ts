import { describe, expect, it } from "vitest";
import { broadcastTime, formatDay, weekday, yearFraction } from "@/shared/lib/dates";

describe("dates", () => {
  it("uses the Buddhist era on Thai pages", () => {
    expect(formatDay("2027-01-02", "th")).toContain("2570");
    expect(formatDay("2027-01-02", "en")).toBe("2 January 2027");
  });

  it("knows the weekday whose colour the site wears", () => {
    expect(weekday("2027-01-02")).toBe(6);
  });

  it("places a day within its year", () => {
    expect(yearFraction("2027-01-01")).toBe(0);
    expect(yearFraction("2027-07-02")).toBeCloseTo(0.5, 1);
  });

  it("counts down to 14:30 in Bangkok", () => {
    expect(broadcastTime("2027-01-02").toISOString()).toBe("2027-01-02T07:30:00.000Z");
  });
});
