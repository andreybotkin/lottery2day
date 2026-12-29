import { describe, expect, it } from "vitest";
import { createCup, SCENE, STICK } from "@/features/oracles/cup";
import { createShakeMeter, REST, type Vector } from "@/features/oracles/shake";

const GRAVITY = 9.8;

/** Numbers that look random but repeat for the same seed. */
function randomFrom(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Shakes a cup through the readings of a phone. Tells what fell out, and when. */
function play(
  force: (second: number) => Vector,
  { seconds = 6, rate = 60, seed = 1, sign = 1 } = {},
) {
  const measure = createShakeMeter();
  const cup = createCup(randomFrom(seed * 7919));
  let fellAt = Infinity;
  let landedAt = Infinity;
  for (let index = 0; index < seconds * rate; index++) {
    const second = index / rate;
    const [x, y, z] = second > fellAt ? [0, 0, 0] : force(second);
    const motion = measure([x * sign, y * sign, (z + GRAVITY) * sign], second * 1000);
    cup.step(motion, 1 / rate);
    if (cup.state.fallen) fellAt = Math.min(fellAt, second);
    if (cup.state.fallen?.landed) landedAt = Math.min(landedAt, second);
  }
  return { fellAt, landedAt, fallen: cup.state.fallen };
}

const swing =
  (strength: number, hertz: number, tilt = 0) =>
  (second: number): Vector => [strength * Math.sin(2 * Math.PI * hertz * second) + tilt, 0, 0];
const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);

describe("a shaken cup", () => {
  it.each([20, 60, 100])("loses a stick at %i readings per second", (rate) => {
    const { fellAt } = play(swing(22, 3), { rate });
    expect(fellAt).toBeGreaterThan(0.6);
    expect(fellAt).toBeLessThan(2.5);
  });

  it("loses it sooner when shaken harder", () => {
    expect(play(swing(35, 4)).fellAt).toBeLessThan(play(swing(15, 3)).fellAt);
  });

  it("works in every direction of the phone", () => {
    const upright = (second: number): Vector => [0, swing(22, 3)(second)[0], 0];
    expect(play(upright).fellAt).toBeLessThan(2.5);
  });

  it("keeps its sticks at rest, on a walk and after a jolt", () => {
    expect(play(() => [0, 0, 0]).fallen).toBeNull();
    expect(play(swing(5, 2)).fallen).toBeNull();
    expect(play((second) => [second > 1 && second < 1.1 ? 40 : 0, 0, 0]).fallen).toBeNull();
  });

  it.each([1, -1])("drops the stick on the side it is tilted to, with sign %i", (sign) => {
    const right = SEEDS.map((seed) => play(swing(22, 3, -6), { seed, sign }).fallen!);
    const share = right.filter(({ x }) => x > SCENE.width / 2).length / SEEDS.length;
    expect(share).toBeGreaterThan(0.6);
  });
});

describe("a fallen stick", () => {
  it.each([13, 22, 40])("comes to lie flat beside the cup after a shake of %i m/s²", (strength) => {
    for (const seed of SEEDS) {
      const { fellAt, landedAt, fallen } = play(swing(strength, 3), { seed, seconds: 9 });
      expect(landedAt - fellAt).toBeLessThan(2);
      expect(Math.abs(Math.cos(fallen!.angle))).toBeLessThan(0.05);
      expect(Math.abs(fallen!.x - SCENE.width / 2)).toBeGreaterThan(70);
      expect(fallen!.x).toBeGreaterThanOrEqual(STICK.length / 2 - 1);
      expect(fallen!.x).toBeLessThanOrEqual(SCENE.width - STICK.length / 2 + 1);
    }
  });

  it("lies down before its number is due, however the cup was shaken", () => {
    const random = randomFrom(4711);
    const times = Array.from({ length: 1000 }, (_, seed) => {
      const [strength, hertz, phase] = [12 + 33 * random(), 2.5 + 2 * random(), random()];
      const { fellAt, landedAt } = play((second) => swing(strength, hertz)(second + phase), {
        seed: seed + 1,
        seconds: 9,
      });
      return landedAt - fellAt;
    }).sort((a, b) => a - b);
    expect(times[950]).toBeLessThan(1);
    expect(times.at(-1)).toBeLessThan(1.5);
  });

  it("leaves a still cup behind", () => {
    const cup = createCup(randomFrom(5));
    for (let index = 0; index < 120; index++) cup.step(REST, 1 / 60);
    expect(cup.isStill()).toBe(true);
    expect(cup.state.tilt).toBeCloseTo(0);
  });
});
