import type { Motion } from "./shake";
import { add, cross, dot, scale, unit, type Vector } from "./vector";

/*
 * The world of the cup: x runs to the right, y away from the visitor and z up. The cup stands at the
 * origin. Lengths are units of the drawing, angles are degrees unless a name says otherwise.
 */
export const CUP = { height: 74, rim: 48, base: 38 };
export const STICK = { length: 98, width: 5.6 };
/** As many as in most Thai temples. */
export const STICKS = 28;
/** Where the sticks stand, just above the bottom of the cup. */
const BOTTOM = 8;
/** A stick that has risen this far is out of the cup. */
const DEPTH = 70;
/** How far from the axis the middle of a stick can be, at its foot and at the rim. */
const ROOM = { foot: 33, neck: 44.5 };
const SPAN = CUP.height - BOTTOM;

/** How much shaking, in m/s, brings out a stick that nothing holds. A hard shake is quicker. */
const EFFORT = 7;
/** The hardest press makes a stick this much slower, and the press at which it is half as much. */
const GRIP = { most: 2, half: 400 };
/** The average pull, in m/s², from which the phone counts as tilted. */
const TILTED = 3;
/** Who shakes away from the body, as in a temple, also holds the cup tipped forward. */
const TIPPED = 14;

const GRAVITY = 1400;
const BOUNCE = 0.3;
const FRICTION = 0.4;
/** Resistance of a thin rod to turning, per unit of mass. */
const INERTIA = STICK.length ** 2 / 12;
const STEP = 1 / 240;
const LONGEST_FRAME = 0.05;
const UP: Vector = [0, 0, 1];
const RADIANS = Math.PI / 180;

/** Something to the side and something ahead. */
export type Flat = readonly [side: number, ahead: number];

/** Where a stick stands: its middle at its foot and at the rim, seen from above. */
export interface Pose {
  foot: Flat;
  neck: Flat;
  lift: number;
}
/** What there is to draw. */
export interface CupView {
  tilt: Flat;
  hop: number;
  sticks: readonly Pose[];
}

/** Sticks fill the cup like the seeds of a sunflower, the farthest first. */
const FULL: readonly Pose[] = Array.from({ length: STICKS }, (_, index): Pose => {
  const share = Math.sqrt((index + 0.5) / STICKS);
  const turn = index * 2.39996;
  const at = (room: number): Flat => [room * share * Math.cos(turn), room * share * Math.sin(turn)];
  return { foot: at(ROOM.foot), neck: at(ROOM.neck), lift: 6 + ((index * 7) % 5) * 4 };
}).sort((a, b) => b.neck[1] - a.neck[1]);
export const AT_REST: CupView = { tilt: [0, 0], hop: 0, sticks: FULL };

/** The direction of something upright after it leans over. */
function leaning([side, ahead]: Flat): Vector {
  const angle = Math.hypot(side, ahead);
  if (angle === 0) return UP;
  const reach = Math.sin(angle * RADIANS) / angle;
  return [side * reach, ahead * reach, Math.cos(angle * RADIANS)];
}

/** Takes a point of the upright cup to where it is once the cup is tilted and lifted. */
export function placeInCup({ tilt, hop }: Pick<CupView, "tilt" | "hop">) {
  const axis = leaning(tilt);
  const hinge = cross(UP, axis);
  const cosine = axis[2];
  // It tips over the edge of its base, so nothing sinks into the floor.
  const height = hop + CUP.base * Math.hypot(...hinge);
  return (point: Vector): Vector => {
    const turned = add(scale(point, cosine), cross(hinge, point));
    const along = add(turned, scale(hinge, dot(hinge, point) / (1 + cosine)));
    return add(along, [0, 0, height]);
  };
}

/** The lower and the upper end of a stick in the upright cup. */
export function endsInCup({ foot, neck, lift }: Pose): readonly [Vector, Vector] {
  const direction = unit([neck[0] - foot[0], neck[1] - foot[1], SPAN]);
  const bottom: Vector = [foot[0], foot[1], BOTTOM];
  return [add(bottom, scale(direction, lift)), add(bottom, scale(direction, lift + STICK.length))];
}

/** One end of a stick, as a disc that slides about in the round cup. */
interface Disc {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Stick {
  readonly foot: Disc;
  readonly neck: Disc;
  /** How hard its neighbours and the wall press on it. */
  pressure: number;
  /** From 0 in the cup to 1 at the point of falling out. */
  out: number;
  /** How fast it drops back into the cup. */
  sinking: number;
  rattle: number;
  rattleSpeed: number;
}

/** A stick in the air or on the floor. */
export interface FallenStick {
  readonly index: number;
  /** Where it flies, on the floor plan. */
  readonly heading: Vector;
  /** How far from the cup its middle comes to lie at least. */
  readonly clearance: number;
  centre: Vector;
  /** From its middle towards the dyed end. */
  direction: Vector;
  speed: Vector;
  spin: Vector;
  landed: boolean;
}

/** A cup of sticks that obeys the motion of a phone. */
export function createCup(random: () => number = Math.random) {
  // Nobody fills a cup twice in the same way.
  const nudged = (at: number) => at + (random() - 0.5) * 3;
  const disc = ([x, y]: Flat): Disc => ({ x: nudged(x), y: nudged(y), vx: 0, vy: 0 });
  const sticks = FULL.map(({ foot, neck }): Stick => ({
    foot: disc(foot),
    neck: disc(neck),
    pressure: 0,
    out: 0,
    sinking: 0,
    rattle: 0,
    rattleSpeed: 0,
  }));
  const leanOf = ({ foot, neck }: Stick): Flat => [
    Math.atan2(neck.x - foot.x, SPAN) / RADIANS,
    Math.atan2(neck.y - foot.y, SPAN) / RADIANS,
  ];

  const tilt: [side: number, ahead: number] = [0, 0];
  const tiltSpeed: [side: number, ahead: number] = [0, 0];
  let hop = 0;
  let hopSpeed = 0;
  let fallen: FallenStick | null = null;
  /** Where the phone pulls sideways on average. Strokes cancel out, a tilt remains. */
  let drift = 0;
  /** How much of the shaking goes from side to side, and how much away and up. */
  let sideways = 0;
  let forwards = 0;

  const isForward = () => forwards >= sideways;

  /** A stick at the brim waits a little for the swing to the side where it should fall. */
  const slipsOut = (stick: Stick) => {
    if (stick.out < 1) return false;
    if (stick.out >= 1.15) return true;
    const lean = leanOf(stick);
    if (isForward()) return tilt[1] + lean[1] > TIPPED;
    return Math.abs(drift) < TILTED || drift * (tilt[0] + lean[0]) > 0;
  };

  const poseOf = (index: number): Pose => {
    const { foot, neck, out, rattle } = sticks[index]!;
    const { lift } = FULL[index]!;
    return {
      foot: [foot.x, foot.y],
      neck: [neck.x, neck.y],
      lift: Math.min(DEPTH, lift + out ** 3 * (DEPTH - lift) + rattle),
    };
  };

  const release = (index: number, { strength }: Motion): FallenStick => {
    const lean = leanOf(sticks[index]!);
    const place = placeInCup({ tilt, hop });
    const [low, high] = endsInCup({ ...poseOf(index), lift: DEPTH }).map(place) as [Vector, Vector];
    const force = Math.min(strength, 40);
    const forward = isForward();
    const side = tilt[0] + lean[0] < 0 ? -1 : 1;
    // Ahead it still drifts to one side, so that the cup does not hide it.
    const heading = unit(
      forward
        ? [side * Math.min(0.85, 0.75 + Math.abs(lean[0]) / 60), 1, 0]
        : [side, lean[1] / 90, 0],
    );
    return {
      index,
      heading,
      clearance: forward ? 172 : 118,
      centre: scale(add(low, high), 0.5),
      direction: scale(add(high, scale(low, -1)), 1 / STICK.length),
      speed: add(scale(heading, (forward ? 130 : 60) + 2.5 * force), [0, 0, 80 + 3 * force]),
      spin: scale(cross(UP, heading), 1.8 + 0.03 * force),
      landed: false,
    };
  };

  const moveCup = (motion: Motion, dt: number) => {
    const share = motion.shaking ? forwards / (forwards + sideways || 1) : 0;
    const pulls = [motion.side, motion.ahead] as const;
    for (const axis of [0, 1] as const) {
      const rest = axis === 1 ? share * TIPPED : 0;
      tiltSpeed[axis] +=
        (pulls[axis] * 550 - (tilt[axis] - rest) * 900 - tiltSpeed[axis] * 20) * dt;
      tilt[axis] = Math.max(-24, Math.min(axis === 1 ? 36 : 24, tilt[axis] + tiltSpeed[axis] * dt));
    }
    hopSpeed += (motion.up * 500 - hop * 900 - hopSpeed * 20) * dt;
    hop = Math.min(14, hop + hopSpeed * dt);
    if (hop <= 0) {
      hop = 0;
      hopSpeed = Math.max(0, hopSpeed);
    }
  };

  /** Lets one end of every stick slide, and keeps them out of each other and inside the cup. */
  const slide = (end: "foot" | "neck", motion: Motion, dt: number) => {
    const room = ROOM[end];
    const force = end === "neck" ? 260 : 150;
    for (const stick of sticks) {
      const disc = stick[end];
      // What is shaken loose falls outwards until the rim holds it.
      const outwards = end === "neck" && motion.shaking ? 6 : 0;
      disc.vx += (motion.side * force + disc.x * outwards - disc.vx * 9) * dt;
      disc.vy += (motion.ahead * force + disc.y * outwards - disc.vy * 9) * dt;
      disc.x += disc.vx * dt;
      disc.y += disc.vy * dt;
    }
    for (let one = 0; one < sticks.length; one++) {
      const a = sticks[one]!;
      for (let two = one + 1; two < sticks.length; two++) press(a, sticks[two]!, end);
      const distance = Math.hypot(a[end].x, a[end].y);
      if (distance > room) {
        const [nx, ny] = [a[end].x / distance, a[end].y / distance];
        a[end].x = nx * room;
        a[end].y = ny * room;
        const speed = a[end].vx * nx + a[end].vy * ny;
        if (speed > 0) {
          a[end].vx -= 1.3 * speed * nx;
          a[end].vy -= 1.3 * speed * ny;
          a.pressure += speed;
        }
      }
    }
  };

  const moveSticks = (motion: Motion, dt: number) => {
    drift += (motion.side - drift) * 2 * dt;
    sideways += (motion.side ** 2 - sideways) * 3 * dt;
    forwards += (motion.ahead ** 2 + motion.up ** 2 - forwards) * 3 * dt;
    slide("foot", motion, dt);
    slide("neck", motion, dt);
    sticks.forEach((stick, index) => {
      stick.pressure *= Math.exp(-12 * dt);
      const freedom = 1 / (1 + (GRIP.most * stick.pressure) / (stick.pressure + GRIP.half));
      const jolt = motion.strength * 260 * freedom;
      stick.rattleSpeed += (jolt - stick.rattle * 700 - stick.rattleSpeed * 10) * dt;
      stick.rattle = Math.max(0, stick.rattle + stick.rattleSpeed * dt);
      if (stick.rattle === 0) stick.rattleSpeed = Math.abs(stick.rattleSpeed) * 0.3;

      if (fallen || !motion.shaking) {
        sink(stick, dt * freedom);
        return;
      }
      // Every stroke lets the sticks slide out a little, and those that are free slide farthest.
      stick.sinking = 0;
      stick.out += (motion.strength / EFFORT) * freedom * dt;
      if (slipsOut(stick)) fallen = release(index, motion);
    });
  };

  return {
    get fallen(): FallenStick | null {
      return fallen;
    },
    view: (): CupView => ({ tilt, hop, sticks: sticks.map((_, index) => poseOf(index)) }),
    /** Whether the cup has come to rest, so that nothing is left to show. */
    isStill: () =>
      Math.hypot(...tiltSpeed) + hopSpeed < 0.5 &&
      sticks.every(
        ({ neck, rattleSpeed, out }) => out === 0 && Math.hypot(neck.vx, neck.vy, rattleSpeed) < 4,
      ),
    step(motion: Motion, seconds: number) {
      for (let left = Math.min(seconds, LONGEST_FRAME); left > 1e-6; left -= STEP) {
        const dt = Math.min(STEP, left);
        moveCup(motion, dt);
        moveSticks(motion, dt);
        if (fallen && !fallen.landed) fall(fallen, dt);
      }
    },
  };
}

export type Cup = ReturnType<typeof createCup>;

/** Nothing holds a stick up once the shaking is over, so it drops to the bottom of the cup. */
function sink(stick: Stick, dt: number) {
  if (stick.out === 0) return;
  stick.sinking += (GRAVITY / DEPTH) * dt;
  const height = stick.out ** 3 - stick.sinking * dt;
  stick.out = height > 0 ? Math.cbrt(height) : 0;
  if (height > 0) return;
  stick.rattleSpeed = Math.min(60, stick.sinking * 8);
  stick.sinking = 0;
}

/** Two sticks that meet push each other away. */
function press(a: Stick, b: Stick, end: "foot" | "neck") {
  const [one, two] = [a[end], b[end]];
  const [x, y] = [two.x - one.x, two.y - one.y];
  if (Math.abs(x) >= STICK.width || Math.abs(y) >= STICK.width) return;
  const distance = Math.hypot(x, y) || 0.01;
  const overlap = STICK.width - distance;
  if (overlap <= 0) return;
  const [nx, ny] = [x / distance, y / distance];
  one.x -= (nx * overlap) / 2;
  one.y -= (ny * overlap) / 2;
  two.x += (nx * overlap) / 2;
  two.y += (ny * overlap) / 2;
  const closing = (one.vx - two.vx) * nx + (one.vy - two.vy) * ny;
  if (closing <= 0) return;
  const push = 0.65 * closing;
  one.vx -= push * nx;
  one.vy -= push * ny;
  two.vx += push * nx;
  two.vy += push * ny;
  a.pressure += push;
  b.pressure += push;
}

/** Both ends of a stick, the dyed one last. */
export const endsOf = ({ centre, direction }: FallenStick): readonly [Vector, Vector] => [
  add(centre, scale(direction, -STICK.length / 2)),
  add(centre, scale(direction, STICK.length / 2)),
];

/** Moves a falling stick: gravity, and a push at either end where it touches the floor. */
function fall(stick: FallenStick, dt: number) {
  stick.speed = add(stick.speed, [0, 0, -GRAVITY * dt]);

  // It slides on until it is clear of the cup, but not off the table. Neither turns it.
  const distance = dot(stick.centre, stick.heading);
  if (stick.centre[2] < 40 && distance < stick.clearance - 7) {
    stick.speed = add(stick.speed, scale(stick.heading, 900 * dt));
  }
  const past = distance - stick.clearance - 35;
  if (past > 0) {
    const brake = past * 400 + dot(stick.speed, stick.heading) * 30;
    stick.speed = add(stick.speed, scale(stick.heading, -brake * dt));
  }

  stick.centre = add(stick.centre, scale(stick.speed, dt));
  stick.direction = unit(add(stick.direction, scale(cross(stick.spin, stick.direction), dt)));
  // So thin a rod cannot roll about its own length.
  const roll = dot(stick.spin, stick.direction);
  stick.spin = add(stick.spin, scale(stick.direction, -roll));

  let touching = 0;
  for (const end of [-1, 1]) {
    const arm = scale(stick.direction, (end * STICK.length) / 2);
    const depth = STICK.width / 2 - stick.centre[2] - arm[2];
    if (depth > -1) touching += 1;
    if (depth <= 0) continue;
    stick.centre = add(stick.centre, [0, 0, depth]);
    const down = -add(stick.speed, cross(stick.spin, arm))[2];
    if (down <= 0) continue;
    const push = (1 + (down > 60 ? BOUNCE : 0)) * down * yielding(arm, UP);
    strike(stick, arm, scale(UP, push));
    const [x, y] = add(stick.speed, cross(stick.spin, arm));
    const slide = unit([x, y, 0]);
    const grip = Math.min(FRICTION * push, Math.hypot(x, y) * yielding(arm, slide));
    strike(stick, arm, scale(slide, -grip));
  }
  if (touching === 2 && Math.hypot(...stick.speed) < 12 && Math.hypot(...stick.spin) < 0.3) {
    stick.landed = true;
  }
}

/** The push that changes the speed of one point of a stick by 1. */
const yielding = (arm: Vector, along: Vector) =>
  1 / (1 + Math.hypot(...cross(arm, along)) ** 2 / INERTIA);

function strike(stick: FallenStick, arm: Vector, push: Vector) {
  stick.speed = add(stick.speed, push);
  stick.spin = add(stick.spin, scale(cross(arm, push), 1 / INERTIA));
}
