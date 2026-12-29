import { describe, expect, it } from "vitest";
import { createDice, DICE_AT_REST, painted, PAIRS, topOf, TRAY } from "@/features/oracles/dice";
import { REST, type Motion } from "@/features/oracles/shake";
import { cross } from "@/features/oracles/vector";
import { randomFrom } from "./random";

const FRAME = 1 / 60;

/** Shakes for a second and waits until the dice lie in pairs. */
function play(seed: number, { force = 24, way = "ahead" as "ahead" | "side" } = {}) {
  const game = createDice(randomFrom(seed));
  let time = 0;
  while (!game.pairs && time < 8) {
    const swing = force * Math.sin(2 * Math.PI * 3 * time + seed);
    const strength = Math.abs(swing);
    const shaken: Motion = { side: 0, ahead: 0, up: strength / 2, strength, shaking: true };
    game.step(time < 1 ? { ...shaken, [way]: swing } : REST, FRAME);
    time += FRAME;
  }
  return { ...game, dice: game.dice, pairs: game.pairs, time };
}

describe("dice in a tray", () => {
  it("stay where they are until somebody shakes them", () => {
    const game = createDice(randomFrom(1));
    for (let index = 0; index < 240; index++) game.step(REST, FRAME);
    expect(game.pairs).toBeNull();
  });

  it("slide when the phone is tilted a little", () => {
    const game = createDice(randomFrom(2));
    const middle = () => game.dice.reduce((sum, { centre }) => sum + centre[0], 0) / 12;
    const before = middle();
    // 15 degrees to the right.
    for (let index = 0; index < 60; index++) game.step({ ...REST, side: 2.5 }, FRAME);
    expect(middle()).toBeGreaterThan(before + 1);
    expect(game.pairs).toBeNull();
  });

  it("are thrown by a light shake, but not by a hand that trembles", () => {
    const shakeWith = (force: number) => {
      const game = createDice(randomFrom(4));
      for (let index = 0; index < 480 && !game.pairs; index++) {
        const ahead = index < 90 ? force * Math.sin(index / 4) : 0;
        game.step({ ...REST, ahead, strength: Math.abs(ahead) }, FRAME);
      }
      return game.pairs;
    };
    expect(shakeWith(1)).toBeNull();
    expect(shakeWith(9)).toHaveLength(PAIRS.length);
  });

  it("come to rest in pairs inside the tray, however they were shaken", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const way = seed % 2 ? "ahead" : "side";
      const { dice, pairs, time } = play(seed, { way, force: 12 + seed });
      expect(time).toBeLessThan(5);
      expect(pairs).toHaveLength(PAIRS.length);
      for (const { centre } of dice) {
        expect(centre[0]).toBeGreaterThan(0);
        expect(centre[0]).toBeLessThan(TRAY.width);
        expect(centre[1]).toBeGreaterThan(0);
        expect(centre[1]).toBeLessThan(TRAY.depth);
      }
    }
  });

  it("show in the picture what the pairs say", () => {
    const { dice, pairs } = play(7);
    PAIRS.forEach(([x, y], index) => {
      const pair = dice
        .filter(({ centre }) => Math.hypot(centre[0] - x, centre[1] - y) < 0.7)
        .sort((a, b) => a.centre[0] - b.centre[0]);
      expect(pair.map((die) => topOf(die).value)).toEqual(pairs![index]);
      for (const die of pair) expect(topOf(die).flat).toBeCloseTo(1, 2);
    });
  });

  it("show every value about equally often", () => {
    const counts = Array<number>(6).fill(0);
    for (let seed = 1; seed <= 60; seed++) {
      for (const value of play(seed * 7919).pairs!.flat()) counts[value - 1]!++;
    }
    const expected = (60 * 12) / 6;
    const chi = counts.reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
    // One fair series in a thousand exceeds this, and the seeds are fixed.
    expect(chi).toBeLessThan(20.5);
  });

  it("are painted as real dice, never as their mirror image", () => {
    for (const die of [...DICE_AT_REST, ...createDice(randomFrom(3)).dice]) {
      const [two, three, one] = painted(die);
      cross(two, three).forEach((value, index) => expect(value).toBeCloseTo(one[index]!));
    }
  });
});
