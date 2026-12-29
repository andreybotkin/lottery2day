"use client";

import { useRef, useState, type RefObject } from "react";
import { createDice, DICE_AT_REST, painted, PAIRS, TRAY, type DieBody } from "./dice";
import { DieFaces } from "./Die";
import { chance } from "./domain/random";
import { SIGN_EVERY_MS } from "./ReadingNumber";
import type { Motion } from "./shake";
import { useSimulation, type ShakenBy } from "./useSimulation";

type Pairs = readonly (readonly [number, number])[];

interface DiceTrayProps {
  shakenBy: ShakenBy;
  motion: RefObject<Motion>;
  /** Tells what the pairs show, from left to right. */
  onRest: (pairs: Pairs) => void;
}

const short = (value: number) => Math.round(value * 1000) / 1000;
const SHAKES_FOR = 1.1;

/** Where a die is, for CSS, whose y axis points down. */
function placed(die: DieBody): string {
  const [x, y, z] = die.centre;
  const [a, b, c] = painted(die);
  const matrix = [
    ...[a[0], -a[1], a[2], 0],
    ...[-b[0], b[1], -b[2], 0],
    ...[c[0], -c[1], c[2], 0],
    ...[0, 0, 0, 1],
  ];
  return `translate3d(${short(x)}em,${short(TRAY.depth - y)}em,${short(z)}em) matrix3d(${matrix.map(short).join()})`;
}
function shadowOf({ centre: [x, y, z] }: DieBody): string {
  const away = (z - 0.5) * 0.12;
  return `translate(${short(x + away)}em,${short(TRAY.depth - y + away)}em) scale(${short(1.1 + z * 0.12)})`;
}

/** A tray of dice that roll as the phone is shaken and line up in pairs. A new key refills it. */
export function DiceTray({ shakenBy, motion, onRest }: DiceTrayProps) {
  const tray = useRef<HTMLDivElement>(null);
  const [pairs, setPairs] = useState<Pairs | null>(null);

  useSimulation({
    shakenBy,
    motion,
    patience: SHAKES_FOR,
    begin: (calm) => {
      const game = createDice(chance);
      return (current, seconds) => {
        game.step(current, seconds);
        const done = game.pairs;
        if (tray.current && (!calm || done)) paint(tray.current, game.dice);
        if (!done) return true;
        setPairs(done);
        onRest(done);
        return false;
      };
    },
  });

  return (
    <div className="dice-tray mx-auto w-full max-w-lg">
      <div ref={tray} aria-hidden className="dice-table">
        {DICE_AT_REST.map((die, index) => (
          <span key={index} className="tray-shadow" style={{ transform: shadowOf(die) }} />
        ))}
        {DICE_AT_REST.map((die, index) => (
          <span key={index} className="tray-die" style={{ transform: placed(die) }}>
            <DieFaces />
          </span>
        ))}
      </div>
      {pairs && (
        <ol>
          {pairs.map(([first, second], index) => {
            const [x, y] = PAIRS[index]!;
            const sum = String(first + second);
            return (
              <li
                key={index}
                className="roll absolute w-0 numerals text-3xl"
                style={{
                  left: `${(x / TRAY.width) * 100}%`,
                  top: `${(1 - (y - 0.85) / TRAY.depth) * 100}%`,
                  animationDelay: `${SIGN_EVERY_MS * index}ms`,
                }}
              >
                <span className="sr-only">{`${first} + ${second} = ${sum}`}</span>
                {/* Only the last digit goes into the number, so it stands out. */}
                <span aria-hidden className="flex justify-center">
                  <span className="text-engraving">{sum.slice(0, -1)}</span>
                  <span className="text-day">{sum.slice(-1)}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/** Sixty times a second, too often for React. */
function paint(tray: HTMLElement, dice: readonly DieBody[]) {
  dice.forEach((die, index) => {
    (tray.children[index] as HTMLElement).style.transform = shadowOf(die);
    (tray.children[dice.length + index] as HTMLElement).style.transform = placed(die);
  });
}
