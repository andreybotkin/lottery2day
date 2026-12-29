import { AT_REST, CUP, endsInCup, endsOf, placeInCup, STICK } from "./cup";
import type { CupView, FallenStick } from "./cup";
import { add, scale, type Vector } from "./vector";

/** The size of the picture. The cup stands at `ground`, in the middle. */
export const PICTURE = { width: 360, height: 218, ground: 182 };
/** The visitor looks down on the table at this angle, from this far away. */
const DOWN = (38 * Math.PI) / 180;
const DISTANCE = 700;
const DYED = 14;
/** Room for half a number at the edge of the picture. */
const MARGIN = 24;
const CORNERS = 28;

type Point = readonly [x: number, y: number];
interface Seen {
  at: Point;
  /** Things farther away look smaller. */
  size: number;
}

function see([x, y, z]: Vector): Seen {
  const size = DISTANCE / (DISTANCE + y * Math.cos(DOWN) - z * Math.sin(DOWN));
  const up = z * Math.cos(DOWN) + y * Math.sin(DOWN);
  return { at: [PICTURE.width / 2 + x * size, PICTURE.ground - up * size], size };
}

// Rounded, because servers and browsers do not agree on the last digits of a sine.
const short = (value: number) => Math.round(value * 10) / 10;
const line = (points: readonly Point[]) =>
  points.map(([x, y], index) => `${index ? "L" : "M"}${short(x)} ${short(y)}`).join("");

const circle = (radius: number, height: number, corners = CORNERS): Vector[] =>
  Array.from({ length: corners }, (_, index) => {
    const angle = (2 * Math.PI * index) / corners;
    return [radius * Math.cos(angle), radius * Math.sin(angle), height];
  });

/** The outline around some points. */
function outline(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (from: readonly Point[]) => {
    const kept: Point[] = [];
    for (const point of from) {
      while (kept.length > 1) {
        const [a, b] = [kept.at(-2)!, kept.at(-1)!];
        if ((b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]) > 0) break;
        kept.pop();
      }
      kept.push(point);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

export interface DrawnStick {
  body: string;
  dyed: string;
  width: number;
}

function drawStick([low, high]: readonly [Vector, Vector]): DrawnStick {
  const neck = add(high, scale(add(low, scale(high, -1)), DYED / STICK.length));
  const [from, middle, to] = [see(low), see(neck), see(high)];
  return {
    body: line([from.at, to.at]),
    dyed: line([middle.at, to.at]),
    width: short(STICK.width * ((from.size + to.size) / 2)),
  };
}

const flatten = ([x, y]: Vector): Vector => [x, y, 0];

export function drawCup(view: CupView) {
  const place = placeInCup(view);
  const seen = (points: readonly Vector[]) => points.map((point) => see(place(point)).at);
  const rim = seen(circle(CUP.rim, CUP.height));
  const all = line(outline([...rim, ...seen(circle(CUP.base, 0))]));
  // The opening faces the visitor until the cup is tipped farther than the visitor looks down.
  const isOpen = (view.tilt[1] * Math.PI) / 180 < DOWN;
  const bandAt = (height: number) => {
    const radius = CUP.base + ((CUP.rim - CUP.base) * height) / CUP.height;
    return line(seen(circle(radius, height).slice(CORNERS / 2 + 1)));
  };
  return {
    shadow: `${line(outline(circle(CUP.base + 4, 0).map((it) => see(flatten(place(it))).at)))}Z`,
    inside: `${line(rim)}Z`,
    // The rim cuts a hole into the wall, through which the sticks show.
    wall: isOpen ? `${all}Z${line(rim)}Z` : `${all}Z`,
    bands: bandAt(56) + bandAt(14),
    sticks: view.sticks.map((pose) => {
      const [low, high] = endsInCup(pose);
      return drawStick([place(low), place(high)]);
    }),
  };
}

export function drawFallen(stick: FallenStick) {
  const [low, high] = endsOf(stick);
  const [from, to] = [see(low).at, see(high).at];
  // The number stands beside the stick: above one that lies across, outside of one that points away.
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  const across: Point = [-dy / length, dx / length];
  const outwards = 2 * Math.sign(stick.centre[0]) * across[0] - across[1];
  const away = (outwards < 0 ? -1 : 1) * 36;
  const middle = see(stick.centre).at;
  const [x, y] = [middle[0] + across[0] * away, middle[1] + across[1] * away];
  return {
    ...drawStick([low, high]),
    shadow: line([see(flatten(low)).at, see(flatten(high)).at]),
    number: [short(Math.max(MARGIN, Math.min(PICTURE.width - MARGIN, x))), short(y)] as Point,
  };
}

/** The mat that the cup stands on and the sticks fall on. */
export const MAT = `${line(circle(1, 0, 90).map(([x, y]) => see([x * 176, 92 + y * 132, 0]).at))}Z`;

export const FULL_CUP = drawCup(AT_REST);

/** The part of the picture that the full cup takes up, as a view box. */
export const CUP_FRAME = (() => {
  const paths = [FULL_CUP.shadow, FULL_CUP.wall, ...FULL_CUP.sticks.map(({ body }) => body)];
  const numbers = paths
    .join(" ")
    .match(/-?[\d.]+/g)!
    .map(Number);
  const [xs, ys] = [0, 1].map((rest) => numbers.filter((_, index) => index % 2 === rest));
  const [left, top] = [Math.min(...xs!) - STICK.width, Math.min(...ys!) - STICK.width];
  const [right, bottom] = [Math.max(...xs!) + STICK.width, Math.max(...ys!) + STICK.width];
  return [left, top, right - left, bottom - top].map(short).join(" ");
})();
