"use client";

import { useTranslations } from "next-intl";
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  type RefObject,
} from "react";
import { chance } from "./domain/random";
import { digitOn, drumAt, FACES, isStill, release, spin, turn, turnTo, type Drum } from "./drums";
import type { Motion } from "./shake";

/** What the digits on the drums are, and which of them the visitor has turned. */
export interface Dialled {
  digits: string;
  mine: readonly boolean[];
}
export interface DrumLockHandle {
  spinAll: () => void;
}

interface DrumLockProps {
  ref: Ref<DrumLockHandle>;
  /** What the drums show until somebody turns them. */
  digits: string;
  /** Whether the phone can be shaken to spin all drums, and how it moves. */
  isShakable: boolean;
  motion: RefObject<Motion>;
  onTurn: () => void;
  /** All drums stand still again. */
  onRest: (dialled: Dialled) => void;
}

const ANGLE = 360 / FACES;
/** A finger that moves less than this, in pixels, taps. */
const TAP = 6;
/** A finger that rests this long, in milliseconds, before it leaves does not flick. */
const HELD = 90;

interface Finger {
  id: number;
  drum: number;
  y: number;
  time: number;
  speed: number;
  travelled: number;
}

const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Ticks as a drum runs over its digits, but not so often that it becomes a hum. */
function createTicker() {
  let last = 0;
  return () => {
    const now = performance.now();
    if (now - last < 45 || !navigator.userActivation?.hasBeenActive) return;
    last = now;
    navigator.vibrate?.(6);
  };
}

/** Six drums to turn with a finger: slowly to choose a digit, or with a flick to leave it to luck. */
export function DrumLock({ ref, digits, isShakable, motion, onTurn, onRest }: DrumLockProps) {
  const t = useTranslations("play.lucky_number");
  const lock = useRef<HTMLDivElement>(null);
  const drums = useRef<Drum[]>(null);
  const finger = useRef<Finger>(null);
  const wasTurning = useRef(false);
  const [isTurning, setIsTurning] = useState(false);

  const all = () => (drums.current ??= [...digits].map((digit) => drumAt(Number(digit))));

  /** Moves everything on by one frame. Tells whether all drums stand still. */
  const next = useEffectEvent((seconds: number, tick: () => void): boolean => {
    const calm = isCalm();
    const held = finger.current?.drum;
    const { shaking, strength } = motion.current;
    const isShaken = isShakable && shaking;
    // Asked before the drums move on, because a short turn is over within a single frame.
    const moves = isShaken || held !== undefined || !all().every(isStill);
    if (!moves) return true;
    if (!wasTurning.current) onTurn();
    all().forEach((drum, index) => {
      if (index === held) return;
      const before = Math.round(drum.at);
      if (isShaken) {
        // Every drum answers a little differently, or all would have the same luck.
        const way = index % 2 ? -1 : 1;
        release(drum, drum.speed + way * strength * (2 + 5 * Math.random()) * seconds);
      }
      turn(drum, seconds);
      while (calm && !isStill(drum)) turn(drum, seconds || 0.02);
      if (Math.round(drum.at) !== before) tick();
    });
    const rests = held === undefined && all().every(isStill);
    paint(lock.current!, all());
    if (rests) {
      onRest({ digits: all().map(digitOn).join(""), mine: all().map(({ isMine }) => isMine) });
    }
    wasTurning.current = !rests;
    return rests;
  });

  // While the phone can be shaken, somebody has to watch it.
  const isWatching = isTurning || isShakable;
  useEffect(() => {
    if (!isWatching) return;
    const tick = createTicker();
    let before = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      if (next(Math.max(0, now - before) / 1000, tick)) setIsTurning(false);
      before = now;
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [isWatching]);

  useImperativeHandle(ref, () => ({
    spinAll: () => {
      all().forEach((drum, index) => {
        spin(drum, index % 2 ? -1 : 1, chance);
      });
      setIsTurning(true);
    },
  }));

  const touch = (event: PointerEvent<HTMLDivElement>, drum: number) => {
    if (finger.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { pointerId: id, clientY: y, timeStamp: time } = event;
    finger.current = { id, drum, y, time, speed: 0, travelled: 0 };
    Object.assign(all()[drum]!, { speed: 0, goal: null });
    setIsTurning(true);
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const held = finger.current;
    if (held?.id !== event.pointerId) return;
    const drum = all()[held.drum]!;
    const moved = event.clientY - held.y;
    const turned = moved / faceOf(event.currentTarget);
    const seconds = Math.max(1, event.timeStamp - held.time) / 1000;
    held.travelled += Math.abs(moved);
    held.speed = 0.4 * held.speed + 0.6 * (turned / seconds);
    held.y = event.clientY;
    held.time = event.timeStamp;
    drum.at += turned;
    if (held.travelled >= TAP) drum.isMine = true;
  };
  const letGo = (event: PointerEvent<HTMLDivElement>) => {
    const held = finger.current;
    if (held?.id !== event.pointerId) return;
    finger.current = null;
    const drum = all()[held.drum]!;
    if (held.travelled >= TAP) {
      release(drum, event.timeStamp - held.time > HELD ? 0 : held.speed);
      return;
    }
    // A tap on the digit above or below brings it to the middle.
    const box = event.currentTarget.getBoundingClientRect();
    const above = (box.top + box.height / 2 - event.clientY) / faceOf(event.currentTarget);
    turnTo(drum, digitOn(drum) + Math.max(-1, Math.min(1, Math.round(above))));
  };

  const press = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    const drum = all()[index]!;
    if (/^\d$/.test(event.key)) {
      turnTo(drum, Number(event.key));
      (event.currentTarget.nextElementSibling as HTMLElement | null)?.focus();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      turnTo(drum, (drum.goal ?? digitOn(drum)) + (event.key === "ArrowUp" ? 1 : -1));
    } else return;
    event.preventDefault();
    setIsTurning(true);
  };

  return (
    <div ref={lock} role="group" aria-label={t("label")} className="drum-lock">
      {[...digits].map((digit, index) => (
        <div
          key={index}
          role="spinbutton"
          tabIndex={0}
          aria-label={t("drum", { number: index + 1 })}
          aria-valuemin={0}
          aria-valuemax={FACES - 1}
          aria-valuenow={Number(digit)}
          data-mine={false}
          className="drum"
          onPointerDown={(event) => touch(event, index)}
          onPointerMove={drag}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          onKeyDown={(event) => press(event, index)}
        >
          <div aria-hidden className="drum-body" style={{ transform: turnedTo(Number(digit)) }}>
            {Array.from({ length: FACES }, (_, face) => (
              <span
                key={face}
                className="drum-face"
                style={{ transform: `rotateX(${face * ANGLE}deg) translateZ(var(--radius))` }}
              >
                {face}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const turnedTo = (at: number) =>
  `translateZ(calc(-1 * var(--radius))) rotateX(${(-at * ANGLE).toFixed(2)}deg)`;

/** The height of one digit, in pixels. */
const faceOf = (drum: HTMLElement) => drum.querySelector<HTMLElement>(".drum-face")!.offsetHeight;

/** Sixty times a second, too often for React. */
function paint(lock: HTMLElement, drums: readonly Drum[]) {
  drums.forEach((drum, index) => {
    const element = lock.children[index] as HTMLElement;
    (element.firstElementChild as HTMLElement).style.transform = turnedTo(drum.at);
    element.dataset.mine = String(drum.isMine);
    element.setAttribute("aria-valuenow", String(digitOn(drum)));
  });
}
