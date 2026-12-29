export type Vector = readonly [x: number, y: number, z: number];

/** How many strokes, each against the previous one, make a stick fall. */
export const STROKES_TO_FALL = 8;
/** Walking stays below this acceleration in m/s², a deliberate shake goes well above it. */
const STROKE_FORCE = 10;
const PAUSE_MS = 700;
/** How fast the estimate of gravity follows the readings. */
const GRAVITY_SHARE = 0.1;

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Counts the strokes of a shake. Only a change of direction counts, so a single jolt, such as
 * putting the phone down, never adds up to a shake. A pause starts the count again.
 */
export function createShakeMeter() {
  let gravity: Vector | null = null;
  let last: Vector | null = null;
  let lastAt = 0;
  let strokes = 0;

  /** Takes a reading that includes gravity, because not every phone can tell the two apart. */
  return (reading: Vector, at: number): number => {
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
    if (last && at - lastAt > PAUSE_MS) {
      last = null;
      strokes = 0;
    }
    if (Math.hypot(...force) >= STROKE_FORCE && (!last || dot(force, last) < 0)) {
      last = force;
      lastAt = at;
      strokes += 1;
    }
    return strokes;
  };
}
