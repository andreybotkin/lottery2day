import type { Random } from "./domain/random";

/*
 * Drums with the digits 0 to 9 around them, as in a combination lock. Positions are digits: a drum at
 * 7.5 stands halfway between 7 and 8, and one at 12 has gone round once and shows 2.
 */
export const FACES = 10;

/** What the bearings take from a turning drum, per second: always, and more the faster it is. */
const FRICTION = 6;
const DRAG = 0.55;
/** Below this speed, in digits per second, the next notch catches the drum. */
const CATCH = 3;
/** The spring in the notch, which comes to rest without swinging. */
const NOTCH = { pull: 160, damping: 25 };
const FASTEST = 45;
const LONGEST_FRAME = 0.05;
const STEP = 1 / 240;

export interface Drum {
  at: number;
  /** In digits per second. */
  speed: number;
  /** The digit that the drum is about to stop at. */
  goal: number | null;
  /** Whether the visitor has turned it. Until then it shows the forecast. */
  isMine: boolean;
}

export const drumAt = (digit: number): Drum => ({
  at: digit,
  speed: 0,
  goal: null,
  isMine: false,
});
export const digitOn = ({ at }: Drum) => ((Math.round(at) % FACES) + FACES) % FACES;
export const isStill = ({ at, speed, goal }: Drum) =>
  goal === null && speed === 0 && Number.isInteger(at);

/** Lets go of a drum at some speed. It runs on by itself. */
export function release(drum: Drum, speed: number) {
  drum.isMine = true;
  drum.goal = null;
  drum.speed = Math.max(-FASTEST, Math.min(FASTEST, speed));
}

/** How far a drum runs, in digits, when it is let go at some speed. */
const reach = (speed: number) =>
  speed / DRAG - (FRICTION / DRAG ** 2) * Math.log(1 + (DRAG * speed) / FRICTION);

/** Gives a drum one to four rounds, with the same chance for every digit. */
export function spin(drum: Drum, way: 1 | -1, random: Random) {
  const distance = FACES * (1 + 3 * random());
  let [slow, fast] = [0, FASTEST];
  for (let index = 0; index < 20; index++) {
    const middle = (slow + fast) / 2;
    if (reach(middle) < distance) slow = middle;
    else fast = middle;
  }
  release(drum, way * slow);
}

/** Turns a drum to a digit, the short way round. */
export function turnTo(drum: Drum, digit: number) {
  const from = Math.round(drum.at);
  const ahead = (((digit - from) % FACES) + FACES) % FACES;
  drum.isMine = true;
  drum.goal = from + (ahead > FACES / 2 ? ahead - FACES : ahead);
}

export function turn(drum: Drum, seconds: number) {
  for (let left = Math.min(seconds, LONGEST_FRAME); left > 1e-6; left -= STEP) {
    if (isStill(drum)) return;
    const dt = Math.min(STEP, left);
    if (drum.goal === null) {
      const slower = (FRICTION + DRAG * Math.abs(drum.speed)) * dt;
      drum.speed = Math.sign(drum.speed) * Math.max(0, Math.abs(drum.speed) - slower);
      if (Math.abs(drum.speed) < CATCH) {
        // It never rolls back over a digit that it has just passed.
        drum.goal = Math.round(drum.at + Math.sign(drum.speed) * 0.4);
      }
    } else {
      const pull = (drum.goal - drum.at) * NOTCH.pull - drum.speed * NOTCH.damping;
      drum.speed += pull * dt;
      if (Math.abs(drum.goal - drum.at) < 0.004 && Math.abs(drum.speed) < 0.1) {
        drum.at = drum.goal;
        drum.speed = 0;
        drum.goal = null;
        return;
      }
    }
    drum.at += drum.speed * dt;
  }
}
