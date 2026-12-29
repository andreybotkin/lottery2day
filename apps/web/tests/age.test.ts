import { describe, expect, it } from "vitest";
import { isConfirmed } from "@/features/age/gate";
import { latestAdultBirthday } from "@/shared/lib/dates";

const NOW = Date.UTC(2026, 11, 29);
const DAY = 24 * 60 * 60 * 1000;

describe("latest birthday of an adult", () => {
  it("lies twenty years back", () => {
    expect(latestAdultBirthday(new Date("2026-12-29T08:00:00Z"))).toBe("2006-12-29");
  });
});

describe("confirmation of age", () => {
  it("is missing until the visitor gives it, and for unreadable values", () => {
    expect(isConfirmed(null, NOW)).toBe(false);
    expect(isConfirmed("yes", NOW)).toBe(false);
  });

  it("holds for a year", () => {
    expect(isConfirmed(String(NOW), NOW + 364 * DAY)).toBe(true);
    expect(isConfirmed(String(NOW), NOW + 366 * DAY)).toBe(false);
  });
});
