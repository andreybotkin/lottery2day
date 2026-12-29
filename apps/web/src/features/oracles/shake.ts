import { add, cross, dot, scale, unit, type Vector } from "./vector";

/** What the things in a phone feel, in m/s² and as seen by the person who holds it. */
export interface Motion {
  /** Pull to the right. A phone tilted to the right pulls there as well. */
  side: number;
  /** Pull away from the visitor. */
  ahead: number;
  /** Push upwards. */
  up: number;
  strength: number;
  /** Whether this is a shake and not just a phone in someone's hand. */
  shaking: boolean;
}

export const REST: Motion = { side: 0, ahead: 0, up: 0, strength: 0, shaking: false };

/** Walking stays below this acceleration in m/s², a deliberate shake goes well above it. */
const STROKE_FORCE = 10;
/** A single jolt, such as putting the phone down, has fewer strokes than this. */
const STROKES_OF_A_SHAKE = 3;
const PAUSE_MS = 700;
/** How fast the estimate of gravity follows the readings. */
const GRAVITY_SHARE = 0.1;

/** With more than this share of gravity along its short side, the phone is held across. */
const ACROSS = 0.8;

/**
 * Where right and ahead are for the visitor, given where up is, all as seen by the phone. Ahead is
 * the top of a phone that lies flat, the back of one that stands, and anything in between.
 */
function bearings(up: Vector) {
  const edge: Vector = Math.abs(up[0]) > ACROSS ? [0, -Math.sign(up[0]), 0] : [1, 0, 0];
  const ahead = unit(cross(up, edge));
  return { right: cross(ahead, up), ahead };
}

/** Turns the readings of a phone into its motion. A stroke counts if it opposes the last one. */
export function createShakeMeter() {
  let gravity: Vector | null = null;
  let last: Vector | null = null;
  let lastAt = 0;
  let strokes = 0;

  /** Takes a reading that includes gravity, because not every phone can tell the two apart. */
  return (reading: Vector, at: number): Motion => {
    gravity ??= reading;
    gravity = add(scale(gravity, 1 - GRAVITY_SHARE), scale(reading, GRAVITY_SHARE));
    const force = add(reading, scale(gravity, -1));
    const strength = Math.hypot(...force);
    if (last && at - lastAt > PAUSE_MS) {
      last = null;
      strokes = 0;
    }
    if (strength >= STROKE_FORCE && (!last || dot(force, last) < 0)) {
      last = force;
      lastAt = at;
      strokes += 1;
    }
    // Safari reports the opposite sign. A phone in use faces its owner, which tells them apart.
    const sign = gravity[1] + gravity[2] < 0 ? -1 : 1;
    const up = unit(scale(gravity, sign));
    const { right, ahead } = bearings(up);
    // Things in the phone lag behind, so they feel the opposite of its own acceleration.
    const pull = scale(force, -sign);
    const roll = Math.abs(up[0]) > ACROSS ? 0 : -gravity[0] * sign;
    return {
      side: dot(pull, right) + roll,
      ahead: dot(pull, ahead),
      up: dot(pull, up),
      strength,
      shaking: strokes >= STROKES_OF_A_SHAKE,
    };
  };
}
