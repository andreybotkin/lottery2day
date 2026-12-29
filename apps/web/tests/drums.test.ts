import { expect, it } from "vitest";
import {
  digitOn,
  drumAt,
  isStill,
  release,
  spin,
  turn,
  turnTo,
  type Drum,
} from "@/features/oracles/drums";
import { randomFrom } from "./random";

/** Lets a drum run until it stops. Tells how long that took, in seconds. */
function run(drum: Drum) {
  let time = 0;
  for (; !isStill(drum) && time < 20; time += 1 / 60) turn(drum, 1 / 60);
  return time;
}

it("a drum stays at the forecast until somebody turns it", () => {
  const drum = drumAt(4);
  expect(run(drum)).toBe(0);
  expect([digitOn(drum), drum.isMine]).toEqual([4, false]);
});

it("a drum turns the short way round to a digit", () => {
  const drum = drumAt(9);
  turnTo(drum, 1);
  expect(drum.goal).toBe(11);
  expect(run(drum)).toBeLessThan(1.2);
  expect([digitOn(drum), drum.isMine]).toEqual([1, true]);
  turnTo(drum, digitOn(drum) - 2);
  run(drum);
  expect(digitOn(drum)).toBe(9);
});

it("a flicked drum runs on and always stops at a digit", () => {
  const random = randomFrom(11);
  for (let index = 0; index < 300; index++) {
    const drum = drumAt(index % 10);
    release(drum, 90 * (random() - 0.5));
    expect(run(drum)).toBeLessThan(6);
    expect(Number.isInteger(drum.at)).toBe(true);
  }
});

it("a harder flick takes a drum farther", () => {
  const [soft, hard] = [drumAt(0), drumAt(0)];
  release(soft, 10);
  release(hard, 30);
  run(soft);
  run(hard);
  expect(soft.at).toBeGreaterThan(2);
  expect(hard.at).toBeGreaterThan(3 * soft.at);
});

it("drums that all spin show every digit about equally often", () => {
  const random = randomFrom(5);
  const counts = Array<number>(10).fill(0);
  for (let index = 0; index < 3000; index++) {
    const drum = drumAt(4);
    spin(drum, index % 2 ? 1 : -1, random);
    run(drum);
    counts[digitOn(drum)]!++;
  }
  for (const count of counts) {
    expect(count).toBeGreaterThan(240);
    expect(count).toBeLessThan(360);
  }
});
