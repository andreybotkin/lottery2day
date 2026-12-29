import type { Motion } from "./shake";
import { add, cross, dot, scale, unit, type Vector } from "./vector";

/*
 * Twelve dice in a tray with a lid. x runs to the right, y away from the visitor and z up to the eye.
 * The edge of a die is the unit of length.
 */
export const TRAY = { width: 9, depth: 7.8, height: 4 };
export const DICE = 12;
const HALF = 0.5;
const GRAVITY = 70;
/** What a pull of 1 m/s² in the phone does to the dice. */
const PULL = 18;
/** A harder pull adds less and less, so that a wild shake stays inside the tray. */
const SOFTENED = 14;
/** Every push also throws them up, as a hand does. That makes light dice, which roll easily. */
const THROW = 10;
/** The force, in m/s², of a hand that holds still. */
const TREMOR = 1.2;
/** Worn edges: a pull also turns the dice over instead of only dragging them along. */
const ROLL = 3;
const FRICTION = 0.4;
const BOUNCE = 0.35;
/** Resistance of a cube to turning, the same around every axis. */
const INERTIA = 1 / 6;
/** Dice meet as balls of this size. That is a little wider than their faces. */
const REACH = 0.62;
const STEP = 1 / 240;
const LONGEST_FRAME = 0.05;
/** They lie still for this long, in seconds, before the throw counts. */
const PATIENCE = 0.15;
/** How far the dice must have turned, in radians and on average, to count as thrown. */
const ROLLED = 2.5;
/** After the throw a crooked phone pulls less and less. It takes these times, in seconds. */
const LETTING_GO = { after: 0.6, within: 0.6 };
const GATHERING = 0.7;

const AXES = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
] as const satisfies readonly Vector[];
const CORNERS: readonly Vector[] = [-HALF, HALF].flatMap((x) =>
  [-HALF, HALF].flatMap((y) => [-HALF, HALF].map((z): Vector => [x, y, z])),
);
/** The value on the side of each axis, and on the side opposite. */
const VALUES = [
  [2, 5],
  [3, 4],
  [1, 6],
] as const;
/** The sides of the tray: a point on each and the direction back inside. */
const SIDES: readonly { offset: number; inwards: Vector }[] = [
  { offset: 0, inwards: [0, 0, 1] },
  { offset: -TRAY.height, inwards: [0, 0, -1] },
  { offset: 0, inwards: [1, 0, 0] },
  { offset: -TRAY.width, inwards: [-1, 0, 0] },
  { offset: 0, inwards: [0, 1, 0] },
  { offset: -TRAY.depth, inwards: [0, -1, 0] },
];

/** Where the axes of a die point. */
export type Turn = readonly [Vector, Vector, Vector];

export interface DieBody {
  /** Which way the pips are painted on. The physics never looks at it, so it cannot favour one. */
  readonly paint: Turn;
  centre: Vector;
  turn: Turn;
  speed: Vector;
  spin: Vector;
}

const rotate = (vector: Vector, spin: Vector, dt: number) =>
  add(vector, scale(cross(spin, vector), dt));

function turned([x, y]: Turn, spin: Vector, dt: number): Turn {
  const first = unit(rotate(x, spin, dt));
  const rough = rotate(y, spin, dt);
  const second = unit(add(rough, scale(first, -dot(rough, first))));
  return [first, second, cross(first, second)];
}

/** Where the painted axes point: the two on the first, the three on the second, the one on the third. */
export function painted({ paint, turn: [x, y, z] }: Pick<DieBody, "paint" | "turn">): Turn {
  const point = ([a, b, c]: Vector) => add(add(scale(x, a), scale(y, b)), scale(z, c));
  return [point(paint[0]), point(paint[1]), point(paint[2])];
}

/** The value on top, and how flat the die lies: 1 is perfectly flat. */
export function topOf(die: Pick<DieBody, "paint" | "turn">): { value: number; flat: number } {
  let best = { value: 1, flat: 0 };
  painted(die).forEach((axis, index) => {
    const flat = Math.abs(axis[2]);
    if (flat > best.flat) best = { value: VALUES[index]![axis[2] > 0 ? 0 : 1], flat };
  });
  return best;
}

/** The 24 ways to paint a die. */
const PAINTS: readonly Turn[] = [0, 1, 2].flatMap((first) =>
  [1, 2].flatMap((next) =>
    [1, -1].flatMap((one) =>
      [1, -1].map((two): Turn => {
        const x = scale(AXES[first]!, one);
        const y = scale(AXES[(first + next) % 3]!, two);
        return [x, y, cross(x, y)];
      }),
    ),
  ),
);

const PLACES: readonly Vector[] = Array.from({ length: DICE }, (_, index): Vector => [
  1.8 + (index % 4) * 1.8,
  5.7 - Math.floor(index / 4) * 1.8,
  HALF,
]);
export const DICE_AT_REST: readonly DieBody[] = PLACES.map((centre, index) => ({
  paint: PAINTS[(index * 7) % PAINTS.length]!,
  centre,
  turn: AXES,
  speed: [0, 0, 0],
  spin: [0, 0, 0],
}));

/** Where the six pairs line up in the end, as the middle of each pair. */
export const PAIRS: readonly (readonly [x: number, y: number])[] = [5.9, 2.4].flatMap((y) =>
  [1.6, 4.5, 7.4].map((x) => [x, y] as const),
);

export type Dice = ReturnType<typeof createDice>;

/** A tray of dice that obeys the motion of a phone. */
export function createDice(random: () => number = Math.random) {
  const dice: DieBody[] = PLACES.map((centre) => ({
    centre: add(centre, [(random() - 0.5) * 0.4, (random() - 0.5) * 0.4, 0]),
    paint: PAINTS[Math.floor(random() * PAINTS.length)]!,
    turn: AXES,
    speed: [0, 0, 0],
    spin: [0, 0, 0],
  }));
  let rolled = 0;
  /** How long the phone has been held still. */
  let calm = 0;
  let quiet = 0;
  /** Once all dice lie flat: their pairs from left to right, and how they get there. */
  let gathering: { from: DieBody; to: Vector; twist: number }[] | null = null;
  let progress = 0;
  let pairs: (readonly [number, number])[] | null = null;

  const isSettled = (die: DieBody) =>
    topOf(die).flat > 0.998 &&
    die.centre[2] < HALF + 0.05 &&
    Math.hypot(...die.speed) < 0.6 &&
    Math.hypot(...die.spin) < 0.8;

  const move = (motion: Motion, dt: number) => {
    const pushed = Math.max(0, motion.strength - TREMOR);
    const tilted = Math.max(0, 1 - Math.max(0, calm - LETTING_GO.after) / LETTING_GO.within);
    const share =
      ((rolled < ROLLED ? 1 : tilted) * PULL) /
      (1 + Math.hypot(motion.side, motion.ahead, motion.up) / SOFTENED);
    const pull: Vector = [
      motion.side * share,
      motion.ahead * share,
      -GRAVITY + motion.up * share + pushed * THROW,
    ];
    for (const die of dice) {
      die.speed = scale(add(die.speed, scale(pull, dt)), 1 - 0.3 * dt);
      die.spin = scale(die.spin, 1 - 0.8 * dt);
      die.spin = add(die.spin, scale([-pull[1], pull[0], 0], ROLL * dt));
      die.centre = add(die.centre, scale(die.speed, dt));
      die.turn = turned(die.turn, die.spin, dt);
    }
    for (let one = 0; one < dice.length; one++) {
      for (let two = one + 1; two < dice.length; two++) meet(dice[one]!, dice[two]!);
    }
    for (const die of dice) for (const side of SIDES) hold(die, side.inwards, side.offset);
  };

  const watch = (motion: Motion, dt: number) => {
    for (const { spin } of dice) rolled += (Math.hypot(spin[0], spin[1]) * dt) / DICE;
    calm = motion.strength > 2 * TREMOR ? 0 : calm + dt;
    if (calm === 0) {
      quiet = 0;
      return;
    }
    if (rolled < ROLLED) return;
    quiet = dice.every(isSettled) ? quiet + dt : 0;
    if (quiet >= PATIENCE) gather();
    // A die that leans on another one gets a knock, as it would at any table.
    for (const die of dice) {
      const still = Math.hypot(...die.speed) < 0.4 && Math.hypot(...die.spin) < 0.6;
      if (still && !isSettled(die)) {
        die.speed = [(random() - 0.5) * 8, (random() - 0.5) * 8, 9];
        die.spin = [(random() - 0.5) * 16, (random() - 0.5) * 16, 0];
      }
    }
  };

  const gather = () => {
    const ordered = [...dice].sort((a, b) => a.centre[0] - b.centre[0]);
    gathering = dice.map((die) => {
      const place = ordered.indexOf(die);
      const [x, y] = PAIRS[Math.floor(place / 2)]!;
      // Whichever of its sides is nearest turns towards the visitor.
      const edge = die.turn.find((axis) => Math.abs(axis[2]) < 0.5)!;
      const angle = Math.atan2(edge[1], edge[0]);
      const twist = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2) - angle;
      return { from: { ...die }, to: [x + (place % 2 ? 0.56 : -0.56), y, HALF], twist };
    });
    pairs = PAIRS.map((_, pair) => [
      topOf(ordered[pair * 2]!).value,
      topOf(ordered[pair * 2 + 1]!).value,
    ]);
  };

  const lineUp = (dt: number) => {
    progress = Math.min(1, progress + dt / GATHERING);
    const eased = progress * progress * (3 - 2 * progress);
    const spun = ([x, y, z]: Vector, by: number): Vector => [
      x * Math.cos(by) - y * Math.sin(by),
      x * Math.sin(by) + y * Math.cos(by),
      z,
    ];
    gathering!.forEach(({ from, to, twist }, index) => {
      const die = dice[index]!;
      die.centre = add(from.centre, scale(add(to, scale(from.centre, -1)), eased));
      const [x, y, z] = from.turn;
      die.turn = [spun(x, twist * eased), spun(y, twist * eased), spun(z, twist * eased)];
    });
  };

  return {
    dice: dice as readonly DieBody[],
    /** What the pairs show, once they lie side by side. */
    get pairs() {
      return progress === 1 ? pairs : null;
    },
    step(motion: Motion, seconds: number) {
      const time = Math.min(seconds, LONGEST_FRAME);
      if (gathering) return lineUp(time);
      for (let left = time; left > 1e-6 && !gathering; left -= STEP) {
        const dt = Math.min(STEP, left);
        move(motion, dt);
        watch(motion, dt);
      }
    },
  };
}

/** How much one point of a die yields to a push. */
const yielding = (arm: Vector, along: Vector) => {
  const [x, y, z] = cross(arm, along);
  return 1 / (1 + (x * x + y * y + z * z) / INERTIA);
};

function strike(die: DieBody, arm: Vector, push: Vector) {
  die.speed = add(die.speed, push);
  die.spin = add(die.spin, scale(cross(arm, push), 1 / INERTIA));
}

/** Keeps the corners of a die on the inner side of a wall. */
function hold(die: DieBody, inwards: Vector, offset: number) {
  if (dot(die.centre, inwards) - offset > 0.87) return;
  for (const [x, y, z] of CORNERS) {
    const [first, second, third] = die.turn;
    const arm = add(add(scale(first, x), scale(second, y)), scale(third, z));
    const depth = offset - dot(add(die.centre, arm), inwards);
    if (depth <= 0) continue;
    die.centre = add(die.centre, scale(inwards, depth * 0.6));
    const speed = add(die.speed, cross(die.spin, arm));
    const closing = -dot(speed, inwards);
    if (closing <= 0) continue;
    const push = (1 + (closing > 3 ? BOUNCE : 0)) * closing * yielding(arm, inwards);
    strike(die, arm, scale(inwards, push));
    const after = add(die.speed, cross(die.spin, arm));
    const along = add(after, scale(inwards, -dot(after, inwards)));
    const slide = Math.hypot(...along);
    if (slide < 1e-6) continue;
    const direction = scale(along, 1 / slide);
    const grip = Math.min(FRICTION * push, slide * yielding(arm, direction));
    strike(die, arm, scale(direction, -grip));
  }
}

/** Two dice that meet push each other away and rub. */
function meet(a: DieBody, b: DieBody) {
  const between = add(b.centre, scale(a.centre, -1));
  const distance = Math.hypot(...between);
  const overlap = 2 * REACH - distance;
  if (overlap <= 0) return;
  const normal = distance > 0 ? scale(between, 1 / distance) : AXES[0];
  a.centre = add(a.centre, scale(normal, -overlap / 2));
  b.centre = add(b.centre, scale(normal, overlap / 2));
  const [armA, armB] = [scale(normal, REACH), scale(normal, -REACH)];
  const speed = add(
    add(a.speed, cross(a.spin, armA)),
    scale(add(b.speed, cross(b.spin, armB)), -1),
  );
  const closing = dot(speed, normal);
  if (closing <= 0) return;
  const push = ((1 + BOUNCE) * closing) / 2;
  const along = add(speed, scale(normal, -closing));
  const slide = Math.hypot(...along);
  const grip = slide > 0 ? Math.min(0.2 * push, slide / 8) / slide : 0;
  const force = add(scale(normal, push), scale(along, grip));
  strike(a, armA, scale(force, -1));
  strike(b, armB, force);
}
