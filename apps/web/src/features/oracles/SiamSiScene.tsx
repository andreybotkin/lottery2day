"use client";

import { useRef, useState, type RefObject } from "react";
import { createCup, STICKS, type Cup } from "./cup";
import { CupPicture, StickPicture } from "./CupPicture";
import { chance } from "./domain/random";
import { numberSticks } from "./domain/chance";
import { drawCup, drawFallen, FULL_CUP, MAT, PICTURE, type DrawnStick } from "./drawing";
import { REST, type Motion } from "./shake";
import { useSimulation, type ShakenBy } from "./useSimulation";

interface SiamSiSceneProps {
  shakenBy: ShakenBy;
  motion: RefObject<Motion>;
  onFall: () => void;
  /** Tells the number of the stick once it lies on the mat. */
  onLand: (stick: number) => void;
}

/** How long the cup may go on trembling after the stick has come to rest, in seconds. */
const AFTERMATH = 1;

/** A cup that moves as it is shaken, until a stick falls out. Give it a new key to refill it. */
export function SiamSiScene({ shakenBy, motion, onFall, onLand }: SiamSiSceneProps) {
  const scene = useRef<SVGSVGElement>(null);
  const [numbers] = useState(() => numberSticks(STICKS, chance));
  const [fallen, setFallen] = useState<number | null>(null);

  useSimulation({
    shakenBy,
    motion,
    begin: (calm) => {
      const cup = createCup();
      let fell = false;
      let landedFor: number | null = null;
      return (current, seconds) => {
        cup.step(fell ? REST : current, seconds);
        if (scene.current) paint(scene.current, cup, calm);
        if (!cup.fallen) return true;
        if (!fell) {
          fell = true;
          onFall();
        }
        if (!cup.fallen.landed) return true;
        if (landedFor === null) {
          const stick = numbers[cup.fallen.index]!;
          setFallen(stick);
          onLand(stick);
        }
        landedFor = (landedFor ?? 0) + seconds;
        return landedFor < AFTERMATH && !cup.isStill();
      };
    },
  });

  return (
    <svg
      ref={scene}
      viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
      aria-hidden
      className="mx-auto w-full max-w-md overflow-visible"
    >
      <path d={MAT} className="fill-stub" />
      <path data-part="cup-shadow" d={FULL_CUP.shadow} className="fill-black opacity-10" />
      <g data-part="fallen" visibility="hidden">
        <path data-part="fallen-shadow" className="stroke-black opacity-10" strokeWidth={6} />
        <StickPicture />
      </g>
      <CupPicture />
      <g data-part="number" visibility="hidden">
        {fallen !== null && (
          <text
            textAnchor="middle"
            dominantBaseline="central"
            className="roll fill-ink font-display text-4xl"
          >
            {fallen}
          </text>
        )}
      </g>
    </svg>
  );
}

/** Sixty times a second, too often for React. A calm scene only shows how it ends. */
function paint(scene: SVGSVGElement, cup: Cup, calm: boolean) {
  const part = (name: string) => scene.querySelector(`[data-part="${name}"]`)!;
  const { fallen } = cup;
  const sticks = part("sticks").children;
  if (fallen) sticks[fallen.index]?.setAttribute("visibility", "hidden");
  if (!calm) {
    const drawn = drawCup(cup.view());
    part("cup-shadow").setAttribute("d", drawn.shadow);
    part("inside").setAttribute("d", drawn.inside);
    part("wall").setAttribute("d", drawn.wall);
    part("bands").setAttribute("d", drawn.bands);
    drawn.sticks.forEach((stick, index) => paintStick(sticks[index]!, stick));
  }
  if (!fallen || (calm && !fallen.landed)) return;
  const drawn = drawFallen(fallen);
  part("fallen").setAttribute("visibility", "visible");
  part("fallen-shadow").setAttribute("d", drawn.shadow);
  paintStick(part("fallen").lastElementChild!, drawn);
  if (!fallen.landed) return;
  part("number").setAttribute("transform", `translate(${drawn.number.join(" ")})`);
  part("number").setAttribute("visibility", "visible");
}

function paintStick(stick: Element, { body, dyed, width }: DrawnStick) {
  stick.setAttribute("stroke-width", String(width));
  stick.firstElementChild!.setAttribute("d", body);
  stick.lastElementChild!.setAttribute("d", dyed);
}
