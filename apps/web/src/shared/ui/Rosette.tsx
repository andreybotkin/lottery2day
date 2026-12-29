import type { CSSProperties } from "react";
import { rosette, waves } from "@/shared/lib/guilloche";

const EVEN = Array<number>(10).fill(0.1);
const RADIUS = 100;

interface RosetteProps {
  probabilities?: readonly number[];
  petals?: number;
  order?: number;
  className?: string;
}

/** An engraved rosette whose shape is the forecast for one digit. Purely decorative. */
export function Rosette({ probabilities = EVEN, petals, order = 0, className }: RosetteProps) {
  return (
    <svg
      viewBox="-100 -100 200 200"
      aria-hidden
      className={className}
      style={{ "--order": order } as CSSProperties}
    >
      {rosette(probabilities, { radius: RADIUS, petals }).map((path, index) => (
        <path key={index} d={path} pathLength={1} className="engraving" strokeWidth={0.9} />
      ))}
    </svg>
  );
}

/** The wavy background of a ticket. */
export function Waves({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1000 400"
      preserveAspectRatio="none"
      aria-hidden
      className={`pointer-events-none absolute inset-0 h-full w-full ${className ?? ""}`}
    >
      {waves(1000, 400, 34).map((path, index) => (
        <path key={index} d={path} className="engraving" strokeWidth={0.6} opacity={0.42} />
      ))}
    </svg>
  );
}
