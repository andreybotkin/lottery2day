import { yearFraction } from "@/shared/lib/dates";

/** Fraction of the radius that stays free in the middle for the readout. */
const HOLE = 0.36;
const EDGE = 0.965;

export interface Mark {
  x: number;
  y: number;
}

export interface Rings {
  years: readonly number[];
  /** Radius of a year's ring in a disc of radius 1. */
  radiusOf: (year: number) => number;
  /** Place of a draw in a disc of radius 1, centred on 0, 0. January is at the top. */
  place: (day: string) => Mark;
}

export function layOutRings(firstDay: string, lastDay: string): Rings {
  const first = yearOf(firstDay);
  const count = yearOf(lastDay) - first + 1;
  const years = Array.from({ length: count }, (_, index) => first + index);
  const step = count > 1 ? (EDGE - HOLE) / (count - 1) : 0;
  const radiusOf = (year: number) => HOLE + (year - first) * step;
  const place = (day: string) => {
    const angle = yearFraction(day) * 2 * Math.PI;
    const radius = radiusOf(yearOf(day));
    return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) };
  };
  return { years, radiusOf, place };
}

/** Index of the mark nearest to a point, or null when none is within reach. */
export function nearest(marks: readonly Mark[], point: Mark, reach: number): number | null {
  let best: number | null = null;
  let bestDistance = reach;
  marks.forEach((mark, index) => {
    const distance = Math.hypot(mark.x - point.x, mark.y - point.y);
    if (distance <= bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

const yearOf = (day: string) => Number(day.slice(0, 4));
