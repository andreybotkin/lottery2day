import { expect, it } from "vitest";
import { noDrawOn, noForecastFor, notYetForecast } from "@/features/assistants/absence";

const calendar = { dates: ["2026-12-17", "2026-12-01", "1995-01-16"], next: "2027-01-02" };

it("names the draw before a day without one", () => {
  expect(noDrawOn("2026-12-05", calendar)).toBe(
    "There was no draw on 2026-12-05. The draw before it was on 2026-12-01.",
  );
});

it("does not claim that a coming draw never took place", () => {
  for (const day of ["2026-12-25", "2027-01-02", "2030-01-01"]) {
    const text = noDrawOn(day, calendar);
    expect(text).toContain("The latest draw was on 2026-12-17");
    expect(text).toContain("planned for 2027-01-02");
    expect(text).not.toContain("There was no draw");
  }
  expect(notYetForecast("2030-01-01", calendar)).toContain("no forecast for 2030-01-01 yet");
});

it("tells where the archive and the forecasts begin", () => {
  expect(noDrawOn("1980-01-01", calendar)).toContain("begins with the draw of 1995-01-16");
  expect(noForecastFor("1995-01-16", "1996-01-16")).toContain("for the draw of 1996-01-16");
  expect(noForecastFor("2001-01-16", "1996-01-16")).toBe("There is no forecast for 2001-01-16.");
});
