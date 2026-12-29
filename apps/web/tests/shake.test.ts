import { describe, expect, it } from "vitest";
import { createCup, endsInCup, placeInCup, STICK } from "@/features/oracles/cup";
import { drawFallen, PICTURE } from "@/features/oracles/drawing";
import { createShakeMeter, REST } from "@/features/oracles/shake";
import { add, dot, scale, type Vector } from "@/features/oracles/vector";
import { randomFrom } from "./random";

/** How people hold a phone: where up, right and ahead are, as the phone sees them. */
const SLANT = Math.SQRT1_2;
const HOLDS = {
  flat: { up: [0, 0, 1], right: [1, 0, 0], ahead: [0, 1, 0] },
  slanted: { up: [0, SLANT, SLANT], right: [1, 0, 0], ahead: [0, SLANT, -SLANT] },
  upright: { up: [0, 1, 0], right: [1, 0, 0], ahead: [0, 0, -1] },
  across: { up: [1, 0, 0], right: [0, -1, 0], ahead: [0, 0, -1] },
} satisfies Record<string, Record<string, Vector>>;
type Hold = keyof typeof HOLDS;
type Way = "right" | "ahead" | "up";

interface Shake {
  way?: Way;
  hold?: Hold;
  strength?: number;
  hertz?: number;
  phase?: number;
  /** How much gravity pulls to the right, in m/s². */
  roll?: number;
}

/** The readings of a phone that someone shakes. */
function swing({
  way = "ahead",
  hold = "slanted",
  strength = 22,
  hertz = 3,
  phase = 0,
  roll = 0,
}: Shake = {}) {
  const { up, right, [way]: along } = { ...HOLDS[hold] };
  const still = add(scale(up, 9.8), scale(right, -roll));
  return (second: number): Vector =>
    add(still, scale(along, strength * Math.sin(2 * Math.PI * hertz * (second + phase))));
}

/** Shakes a cup through the readings of a phone. Tells what fell out, and when. */
function play(
  readings: (second: number) => Vector,
  { seconds = 6, rate = 60, seed = 1, sign = 1 } = {},
) {
  const measure = createShakeMeter();
  const cup = createCup(randomFrom(seed * 7919));
  let fellAt = Infinity;
  let landedAt = Infinity;
  for (let index = 0; index < seconds * rate && landedAt === Infinity; index++) {
    const second = index / rate;
    const motion = measure(scale(readings(second), sign), second * 1000);
    cup.step(second > fellAt ? REST : motion, 1 / rate);
    if (cup.fallen) fellAt = Math.min(fellAt, second);
    if (cup.fallen?.landed) landedAt = second;
  }
  return { fellAt, landedAt, fallen: cup.fallen };
}

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const holds = Object.keys(HOLDS) as Hold[];

describe("the motion of a phone", () => {
  const strongest = (shake: Shake, sign = 1) => {
    const measure = createShakeMeter();
    const readings = swing(shake);
    const seen = Array.from({ length: 120 }, (_, index) =>
      measure(scale(readings(index / 60), sign), (index / 60) * 1000),
    ).slice(60);
    const reach = (way: "side" | "ahead" | "up") =>
      Math.max(...seen.map((it) => Math.abs(it[way])));
    return { right: reach("side"), ahead: reach("ahead"), up: reach("up") };
  };

  it.each(holds)("tells ahead, right and up apart in a phone held %s", (hold) => {
    for (const way of ["ahead", "right"] as const) {
      const { [way]: along, ...others } = strongest({ way, hold });
      expect(along).toBeGreaterThan(15);
      for (const other of Object.values(others)) expect(other).toBeLessThan(along / 2);
    }
  });

  it("pulls against the acceleration, whatever sign the browser uses", () => {
    for (const sign of [1, -1]) {
      const measure = createShakeMeter();
      measure(scale([0, 7, 7], sign), 0);
      expect(measure(scale([0, 7, -13], sign), 16).ahead).toBeLessThan(0);
      expect(measure(scale([0, 7, 27], sign), 32).ahead).toBeGreaterThan(0);
    }
  });
});

describe("a shaken cup", () => {
  it.each([20, 60, 100])("loses a stick at %i readings per second", (rate) => {
    const { fellAt } = play(swing(), { rate });
    expect(fellAt).toBeGreaterThan(0.6);
    expect(fellAt).toBeLessThan(2.5);
  });

  it("loses it sooner when shaken harder", () => {
    const hard = play(swing({ strength: 35, hertz: 4 }));
    expect(hard.fellAt).toBeLessThan(play(swing({ strength: 15 })).fellAt);
  });

  it("keeps its sticks at rest, on a walk and after a jolt", () => {
    const still = swing({ strength: 0 });
    expect(play(still).fallen).toBeNull();
    expect(play(swing({ strength: 5, hertz: 2 })).fallen).toBeNull();
    const jolt = (second: number) =>
      add(still(second), [second > 1 && second < 1.1 ? 40 : 0, 0, 0]);
    expect(play(jolt).fallen).toBeNull();
  });

  it.each(holds)("loses the stick ahead when a phone held %s is shaken that way", (hold) => {
    for (const seed of SEEDS) {
      const { fallen } = play(swing({ hold }), { seed });
      expect(fallen!.centre[1]).toBeGreaterThan(110);
      expect(Math.abs(fallen!.centre[0])).toBeLessThan(1.3 * fallen!.centre[1]);
    }
  });

  it("loses it to either side when shaken from side to side", () => {
    const sides = SEEDS.map((seed) => play(swing({ way: "right", phase: seed / 60 }), { seed }));
    for (const { fallen } of sides) {
      expect(Math.abs(fallen!.centre[0])).toBeGreaterThan(80);
      expect(Math.abs(fallen!.centre[1])).toBeLessThan(95);
    }
    const right = sides.filter(({ fallen }) => fallen!.centre[0] > 0).length;
    expect(right).toBeGreaterThan(10);
    expect(right).toBeLessThan(50);
  });

  it.each([1, -1])("loses it on the side it is tilted to, with sign %i", (sign) => {
    const readings = swing({ way: "right", roll: 6 });
    const right = SEEDS.filter((seed) => play(readings, { seed, sign }).fallen!.centre[0] > 0);
    expect(right.length / SEEDS.length).toBeGreaterThan(0.6);
  });

  it("tips over the edge of its base and keeps its shape", () => {
    const place = placeInCup({ tilt: [12, 30], hop: 0 });
    const [low, high] = endsInCup({ foot: [5, 5], neck: [9, 2], lift: 20 }).map(place) as [
      Vector,
      Vector,
    ];
    const along = add(high, scale(low, -1));
    expect(Math.sqrt(dot(along, along))).toBeCloseTo(STICK.length);
    expect(place([0, 0, 0])[2]).toBeGreaterThan(0);
    expect(place([0, 0, 70])[1]).toBeGreaterThan(30);
  });

  it("lets the other sticks drop back once one has fallen", () => {
    const measure = createShakeMeter();
    const cup = createCup(randomFrom(9));
    const readings = swing();
    let second = 0;
    for (; !cup.fallen; second += 1 / 60)
      cup.step(measure(readings(second), second * 1000), 1 / 60);
    const height = () =>
      Math.max(
        ...cup
          .view()
          .sticks.filter((_, index) => index !== cup.fallen!.index)
          .map(({ lift }) => lift),
      );
    const before = height();
    for (let frame = 0; frame < 45; frame++) cup.step(REST, 1 / 60);
    expect(before).toBeGreaterThan(30);
    expect(height()).toBeLessThan(25);
  });

  it("comes to rest", () => {
    const cup = createCup(randomFrom(5));
    for (let index = 0; index < 120; index++) cup.step(REST, 1 / 60);
    expect(cup.isStill()).toBe(true);
    expect(cup.view().tilt[1]).toBeCloseTo(0);
  });
});

describe("a fallen stick", () => {
  it("lies flat and in the picture before its number is due, however the cup was shaken", () => {
    const random = randomFrom(4711);
    const times = Array.from({ length: 200 }, (_, seed) => {
      const { fellAt, landedAt, fallen } = play(
        swing({
          way: (["ahead", "right", "up"] as const)[seed % 3]!,
          strength: 12 + 33 * random(),
          hertz: 2.5 + 2 * random(),
          phase: random(),
        }),
        { seed: seed + 1, seconds: 12 },
      );
      expect(Math.abs(fallen!.direction[2])).toBeLessThan(0.05);
      const { number } = drawFallen(fallen!);
      expect(number[0]).toBeGreaterThan(18);
      expect(number[0]).toBeLessThan(PICTURE.width - 18);
      expect(number[1]).toBeGreaterThan(14);
      return landedAt - fellAt;
    }).sort((a, b) => a - b);
    expect(times[190]).toBeLessThan(1.35);
    expect(times.at(-1)).toBeLessThan(1.6);
  });
});
