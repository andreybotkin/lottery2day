"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { AT_REST, createCup, SCENE, STICK, type Cup } from "./cup";
import { CupBody } from "./OracleSign";
import { REST, type Motion } from "./shake";

interface SiamSiSceneProps {
  /** Who shakes the cup. */
  shakenBy: "nobody" | "phone" | "itself";
  motion: RefObject<Motion>;
  /** The number on the fallen stick, once the oracle has told it. */
  number?: string;
  onFall: () => void;
}

const { width, height, floor } = SCENE;
const CENTRE = width / 2;
const INSIDE = floor - 8;

/** The motion of a cup in a steady hand, for everyone who does not shake a phone. */
function createHand(): (seconds: number) => Motion {
  const force = (20 + 8 * Math.random()) * (Math.random() < 0.5 ? -1 : 1);
  const pace = 2 * Math.PI * (3 + Math.random());
  return (seconds) => {
    const side = force * Math.sin(pace * seconds);
    return { side, up: Math.abs(side) / 2, strength: Math.abs(side), shaking: true };
  };
}

/** A cup that moves as it is shaken, until a stick falls out. Give it a new key to refill it. */
export function SiamSiScene({ shakenBy, motion, number, onFall }: SiamSiSceneProps) {
  const cupRef = useRef<SVGGElement>(null);
  const sticksRef = useRef<SVGGElement>(null);
  const fallenRef = useRef<SVGGElement>(null);
  const labelRef = useRef<SVGGElement>(null);
  // Once it moves it goes on until the stick lies still, also after the shaking is over.
  const [started, setStarted] = useState(false);
  if (shakenBy !== "nobody" && !started) setStarted(true);

  const paint = (cup: Cup, calm: boolean) => {
    const { tilt, hop, fallen } = cup.state;
    if (!calm) {
      cupRef.current?.setAttribute(
        "transform",
        `translate(0 ${-hop}) rotate(${tilt} ${CENTRE} ${floor})`,
      );
    }
    AT_REST.forEach((_, index) => {
      const stick = sticksRef.current?.children[index];
      if (index === fallen?.index) stick?.setAttribute("visibility", "hidden");
      if (calm) return;
      const { lean, lift } = cup.poseOf(index);
      stick?.setAttribute("transform", inCup(lean, lift));
    });
    if (!fallen || (calm && !fallen.landed)) return;
    const angle = (fallen.angle * 180) / Math.PI;
    fallenRef.current?.setAttribute("visibility", "visible");
    fallenRef.current?.setAttribute(
      "transform",
      `translate(${fallen.x} ${fallen.y}) rotate(${angle})`,
    );
    if (!fallen.landed) return;
    labelRef.current?.setAttribute("transform", `translate(${fallen.x} ${floor - 20})`);
    labelRef.current?.setAttribute("visibility", "visible");
  };

  const motionAt = useEffectEvent((seconds: number, hand: ReturnType<typeof createHand>) =>
    shakenBy === "itself" ? hand(seconds) : motion.current,
  );
  const announce = useEffectEvent(onFall);
  const show = useEffectEvent(paint);

  useEffect(() => {
    if (!started) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cup = createCup();
    const hand = createHand();
    let fell = false;
    let before: number | null = null;
    let elapsed = 0;
    let frame = requestAnimationFrame(function next(now) {
      const seconds = before === null ? 0 : (now - before) / 1000;
      before = now;
      elapsed += seconds;
      cup.step(fell ? REST : motionAt(elapsed, hand), seconds);
      show(cup, calm);
      if (cup.state.fallen && !fell) {
        fell = true;
        announce();
      }
      if (!cup.state.fallen?.landed || !cup.isStill()) frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [started]);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      className="mx-auto w-full max-w-md overflow-visible"
    >
      <path d={`M0 ${floor}H${width}`} className="stroke-rule" strokeWidth={1.5} />
      <g ref={cupRef}>
        <g ref={sticksRef}>
          {AT_REST.map(({ lean, lift }) => (
            <g key={lean} transform={inCup(lean, lift)}>
              <Stick />
            </g>
          ))}
        </g>
        <g transform={`translate(${CENTRE - 60} ${floor - 128})`}>
          <CupBody />
        </g>
      </g>
      <g ref={fallenRef} visibility="hidden">
        <Stick />
      </g>
      <g ref={labelRef} visibility="hidden">
        {number && (
          <text textAnchor="middle" className="roll fill-ink font-display text-4xl">
            {number}
          </text>
        )}
      </g>
    </svg>
  );
}

const inCup = (lean: number, lift: number) =>
  `rotate(${lean} ${CENTRE} ${INSIDE}) translate(${CENTRE} ${INSIDE - STICK.length / 2 - lift})`;

/** A stick around its own centre, with the dyed end up. */
function Stick() {
  const shape = { x: -STICK.width / 2, y: -STICK.length / 2, width: STICK.width, rx: 2 };
  return (
    <>
      <rect {...shape} height={STICK.length} className="fill-engraving" />
      <rect {...shape} height={14} className="fill-day" />
    </>
  );
}
