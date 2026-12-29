import { describe, expect, it } from "vitest";
import { latestAdultBirthday } from "@/shared/lib/dates";

describe("latest birthday of an adult", () => {
  it("lies twenty years back", () => {
    expect(latestAdultBirthday(new Date("2026-12-29T08:00:00Z"))).toBe("2006-12-29");
  });
});
