import { describe, expect, it } from "vitest";
import { winsOf } from "@/features/draws/wins";
import type { WinningNumbers } from "@/shared/api/types";

const DRAW: WinningNumbers = {
  held_on: "2026-12-17",
  prizes: { first: ["605203"], front3: ["605", "111"], last3: ["203"], last2: ["48"] },
};

describe("wins of a number", () => {
  it("counts every prize that a ticket can win at once", () => {
    expect(winsOf("605203", [DRAW])).toEqual([
      { heldOn: "2026-12-17", prizes: ["first", "front3", "last3"] },
    ]);
  });

  it("compares only the digits that a prize looks at", () => {
    expect(winsOf("999948", [DRAW])[0]?.prizes).toEqual(["last2"]);
    expect(winsOf("489999", [DRAW])).toEqual([]);
    expect(winsOf("203605", [DRAW])).toEqual([]);
  });
});
