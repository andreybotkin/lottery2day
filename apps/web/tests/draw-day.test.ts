import { describe, expect, it } from "vitest";
import { drawOfTheDay } from "@/features/draw-day/schedule";
import { chanceOfAnyHit, hitsOf } from "@/features/draw-day/score";
import type { HistoryEntry } from "@/shared/api/types";

const at = (time: string) => new Date(`${time}:00+07:00`);

describe("the draw that opens the home page", () => {
  it("is none before the broadcast", () => {
    expect(drawOfTheDay(at("2027-01-02T14:29"), "2027-01-02", "2026-12-17")).toBeNull();
  });

  it("is today's from the broadcast on, before there is a result", () => {
    expect(drawOfTheDay(at("2027-01-02T14:30"), "2027-01-02", "2026-12-17")).toBe("2027-01-02");
  });

  it("stays until midnight in Bangkok, after the next forecast is sealed", () => {
    expect(drawOfTheDay(at("2027-01-02T23:59"), "2027-01-17", "2027-01-02")).toBe("2027-01-02");
    expect(drawOfTheDay(at("2027-01-03T00:00"), "2027-01-17", "2027-01-02")).toBeNull();
  });

  it("stays longer while the result is missing", () => {
    expect(drawOfTheDay(at("2027-01-03T09:00"), "2027-01-02", "2026-12-17")).toBe("2027-01-02");
  });
});

describe("the score of a sealed forecast", () => {
  const entry = (outcome: HistoryEntry["outcome"], chance: number): HistoryEntry => ({
    held_on: "2027-01-02",
    origin: "live",
    picks: [],
    winners: [],
    outcome,
    chance,
  });

  it("names the hits and the chance of blind luck", () => {
    const entries = {
      first: entry("miss", 0),
      last3: entry("close", 0.5),
      last2: entry("hit", 0.5),
    };
    expect(hitsOf(entries)).toEqual(["last2"]);
    expect(chanceOfAnyHit(entries)).toBe(0.75);
  });
});
