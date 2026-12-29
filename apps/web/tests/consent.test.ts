import { describe, expect, it } from "vitest";
import { analyticsCookies, parseConsent, serializeConsent } from "@/features/consent/store";

const NOW = Date.UTC(2026, 11, 29);
const DAY = 24 * 60 * 60 * 1000;

describe("consent", () => {
  it("is undecided until the visitor chooses, and for unreadable values", () => {
    expect(parseConsent(null, NOW)).toBe("undecided");
    expect(parseConsent("yes", NOW)).toBe("undecided");
    expect(parseConsent("granted", NOW)).toBe("undecided");
  });

  it("remembers a choice for a year", () => {
    const stored = serializeConsent("granted", NOW);
    expect(parseConsent(stored, NOW + 364 * DAY)).toBe("granted");
    expect(parseConsent(stored, NOW + 366 * DAY)).toBe("undecided");
  });

  it("asks again when the question has changed, but only those who agreed", () => {
    expect(parseConsent(`granted@${NOW}`, NOW)).toBe("undecided");
    expect(parseConsent(`denied@${NOW}`, NOW)).toBe("denied");
  });

  it("recognises only the cookies of Google Analytics", () => {
    const cookies = "_ga=GA1.1.1; NEXT_LOCALE=th; _ga_ABC123=GS2.1; _gallery=1";
    expect(analyticsCookies(cookies)).toEqual(["_ga", "_ga_ABC123"]);
  });
});
