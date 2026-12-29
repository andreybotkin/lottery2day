export type Vector = readonly [x: number, y: number, z: number];

/** What the things in a phone feel, in m/s² and as the visitor sees the screen. */
export interface Motion {
  /** Pull to the right. A phone tilted to the right pulls there as well. */
  side: number;
  /** Push upwards. */
  up: number;
  strength: number;
  /** Whether this is a shake and not just a phone in someone's hand. */
  shaking: boolean;
}

export const REST: Motion = { side: 0, up: 0, strength: 0, shaking: false };

/** Walking stays below this acceleration in m/s², a deliberate shake goes well above it. */
const STROKE_FORCE = 10;
/** A single jolt, such as putting the phone down, has fewer strokes than this. */
const STROKES_OF_A_SHAKE = 3;
const PAUSE_MS = 700;
/** How fast the estimate of gravity follows the readings. */
const GRAVITY_SHARE = 0.1;

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Turns the readings of a phone into its motion. A stroke counts if it opposes the last one. */
export function createShakeMeter() {
  let gravity: Vector | null = null;
  let last: Vector | null = null;
  let lastAt = 0;
  let strokes = 0;

  /** Takes a reading that includes gravity, because not every phone can tell the two apart. */
  return (reading: Vector, at: number): Motion => {
    const [x, y, z]: Vector = gravity ?? reading;
    gravity = [
      x + (reading[0] - x) * GRAVITY_SHARE,
      y + (reading[1] - y) * GRAVITY_SHARE,
      z + (reading[2] - z) * GRAVITY_SHARE,
    ];
    const force: Vector = [
      reading[0] - gravity[0],
      reading[1] - gravity[1],
      reading[2] - gravity[2],
    ];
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
    return {
      side: -reading[0] * sign,
      up: -(force[1] + force[2]) * sign,
      strength,
      shaking: strokes >= STROKES_OF_A_SHAKE,
    };
  };
}
