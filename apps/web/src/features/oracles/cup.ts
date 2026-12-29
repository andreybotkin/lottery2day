import type { Motion } from "./shake";

/** The scene, in units of its SVG. The cup stands in the middle of the floor. */
export const SCENE = { width: 360, height: 188, floor: 180 };
export const STICK = { length: 90, width: 7 };
const CENTRE = SCENE.width / 2;
/** Where the sticks stand, just above the bottom of the cup. */
const BOTTOM = 8;
/** A stick that has risen this far is out of the cup. */
const DEPTH = 64;

/** How much shaking, in m/s, brings the loosest stick out. A hard shake gets there sooner. */
const EFFORT = 12;
/** The average pull, in m/s², from which the phone counts as tilted. */
const TILTED = 3;
const GRAVITY = 1400;
const BOUNCE = 0.3;
const FRICTION = 0.4;
/** Resistance of a thin rod to turning, per unit of mass. */
const INERTIA = STICK.length ** 2 / 12;
const STEP = 1 / 240;
const LONGEST_FRAME = 0.05;

/** How far each stick leans when nobody touches the cup, in degrees. */
export const LEANS = [-16, -9, -3, 4, 10, 17];
/** How close to the edge the middle of a lying stick may come. */
const REACH = STICK.length / 2 + 5;
const RADIANS = Math.PI / 180;

/** Sticks of a cup at rest stand at different heights. */
const heightOf = (index: number) => 8 + (2 - (index % 3)) * 8;

export interface Pose {
  /** In degrees. */
  lean: number;
  lift: number;
}
export const AT_REST = LEANS.map((lean, index): Pose => ({ lean, lift: heightOf(index) }));

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

interface Stick {
  readonly rest: number;
  /** How easily it moves, up to 1. */
  readonly loose: number;
  lean: number;
  leanSpeed: number;
  /** From 0 in the cup to 1 at the point of falling out. */
  out: number;
  rattle: number;
  rattleSpeed: number;
}

/** A stick in the air or on the floor. Its angle in radians runs clockwise from upright. */
export interface FallenStick {
  readonly index: number;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  spin: number;
  landed: boolean;
}

/** A cup of sticks that obeys the motion of a phone. */
export function createCup(random: () => number = Math.random) {
  const sticks = LEANS.map((rest): Stick => ({
    rest,
    loose: 0.55 + 0.3 * random(),
    lean: rest,
    leanSpeed: 0,
    out: 0,
    rattle: 0,
    rattleSpeed: 0,
  }));
  // One stick is always the loosest, so the effort to get it out stays the same.
  const loosest = Math.min(sticks.length - 1, Math.floor(random() * sticks.length));
  sticks[loosest] = { ...sticks[loosest]!, loose: 1 };

  const cup = { tilt: 0, hop: 0, fallen: null as FallenStick | null };
  let tiltSpeed = 0;
  let hopSpeed = 0;
  /** Where the phone pulls on average. Strokes cancel out, a tilt remains. */
  let drift = 0;

  /** A stick at the brim waits a little for the swing to the side the phone is tilted to. */
  const slipsOut = ({ out, lean }: Stick) =>
    out >= 1.15 || (out >= 1 && (Math.abs(drift) < TILTED || drift * (cup.tilt + lean) > 0));

  const release = (index: number, { strength }: Motion) => {
    const { lean } = sticks[index]!;
    const angle = (cup.tilt + lean) * RADIANS;
    const reach = DEPTH + STICK.length / 2;
    const side = angle < 0 ? -1 : 1;
    const force = Math.min(strength, 40);
    cup.fallen = {
      index,
      x: CENTRE + Math.sin(angle) * reach,
      y: SCENE.floor - BOTTOM - cup.hop - Math.cos(angle) * reach,
      angle,
      vx: side * (60 + 2.5 * force),
      vy: -(80 + 3 * force),
      spin: side * (1.8 + 0.03 * force),
      landed: false,
    };
  };

  const moveCup = (motion: Motion, dt: number) => {
    tiltSpeed += (motion.side * 550 - cup.tilt * 900 - tiltSpeed * 20) * dt;
    cup.tilt = clamp(cup.tilt + tiltSpeed * dt, 24);
    hopSpeed += (motion.up * 500 - cup.hop * 900 - hopSpeed * 20) * dt;
    cup.hop = Math.min(14, cup.hop + hopSpeed * dt);
    if (cup.hop <= 0) {
      cup.hop = 0;
      hopSpeed = Math.max(0, hopSpeed);
    }
  };

  const moveSticks = (motion: Motion, dt: number) => {
    drift += (motion.side - drift) * 2 * dt;
    sticks.forEach((stick, index) => {
      const pull = motion.side * 700 * stick.loose;
      stick.leanSpeed += (pull - (stick.lean - stick.rest) * 500 - stick.leanSpeed * 14) * dt;
      stick.lean += stick.leanSpeed * dt;
      if (Math.abs(stick.lean) > 20) {
        stick.lean = clamp(stick.lean, 20);
        stick.leanSpeed *= -0.4;
      }
      const jolt = motion.strength * 260 * stick.loose;
      stick.rattleSpeed += (jolt - stick.rattle * 700 - stick.rattleSpeed * 10) * dt;
      stick.rattle = Math.max(0, stick.rattle + stick.rattleSpeed * dt);
      if (stick.rattle === 0) stick.rattleSpeed = Math.abs(stick.rattleSpeed) * 0.3;

      if (cup.fallen) return;
      // A stick on the side of the pull climbs faster.
      const favour = 1 + 0.4 * Math.sign(motion.side) * (stick.lean / 20);
      stick.out = motion.shaking
        ? stick.out + (motion.strength / EFFORT) * stick.loose * favour * dt
        : Math.max(0, stick.out - 0.25 * dt);
      if (slipsOut(stick)) release(index, motion);
    });
  };

  return {
    state: cup,
    /** Where a stick stands inside the cup. */
    poseOf(index: number): Pose {
      const { lean, out, rattle } = sticks[index]!;
      const height = heightOf(index);
      return { lean, lift: Math.min(DEPTH, height + out ** 3 * (DEPTH - height) + rattle) };
    },
    /** Whether the cup has come to rest, so that nothing is left to show. */
    isStill: () =>
      Math.abs(tiltSpeed) + hopSpeed < 0.5 &&
      sticks.every((it) => Math.abs(it.leanSpeed) + Math.abs(it.rattleSpeed) < 0.5),
    step(motion: Motion, seconds: number) {
      for (let left = Math.min(seconds, LONGEST_FRAME); left > 1e-6; left -= STEP) {
        const dt = Math.min(STEP, left);
        moveCup(motion, dt);
        moveSticks(motion, dt);
        if (cup.fallen && !cup.fallen.landed) fall(cup.fallen, dt);
      }
    },
  };
}

export type Cup = ReturnType<typeof createCup>;

/** Moves a falling stick: gravity, and a push at either end where it touches the floor. */
function fall(stick: FallenStick, dt: number) {
  stick.vy += GRAVITY * dt;
  // The foot of the cup is in the way.
  const side = stick.x < CENTRE ? -1 : 1;
  if (stick.y > SCENE.floor - 40 && Math.abs(stick.x - CENTRE) < 88) stick.vx += side * 900 * dt;

  // The edges draw it back without turning it. Against a wall it could come to stand upright.
  const past = stick.x - Math.max(REACH, Math.min(SCENE.width - REACH, stick.x));
  if (past !== 0) stick.vx -= (past * 400 + stick.vx * 30) * dt;

  stick.x += stick.vx * dt;
  stick.y += stick.vy * dt;
  stick.angle += stick.spin * dt;

  let touching = 0;
  for (const end of [-1, 1]) {
    const rx = (Math.sin(stick.angle) * end * STICK.length) / 2;
    const ry = (-Math.cos(stick.angle) * end * STICK.length) / 2;
    const depth = stick.y + ry - (SCENE.floor - STICK.width / 2);
    if (depth > -1) touching += 1;
    if (depth > 0) {
      stick.y -= depth;
      const down = stick.vy + stick.spin * rx;
      if (down > 0) {
        const push = ((1 + (down > 60 ? BOUNCE : 0)) * down) / (1 + rx ** 2 / INERTIA);
        stick.vy -= push;
        stick.spin -= (push * rx) / INERTIA;
        const slide = stick.vx - stick.spin * ry;
        const grip = clamp(slide / (1 + ry ** 2 / INERTIA), FRICTION * push);
        stick.vx -= grip;
        stick.spin += (grip * ry) / INERTIA;
      }
    }
  }
  if (touching === 2 && Math.hypot(stick.vx, stick.vy) < 12 && Math.abs(stick.spin) < 0.3) {
    stick.landed = true;
  }
}
