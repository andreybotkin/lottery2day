/*
 * Cards on a table, seen from above. x runs to the right and y down, as on the screen. The unit is a
 * tenth of the width of the table.
 */
export const TABLE = { width: 10, height: 8.4 };
export const CARD = { width: 2, height: 2 * (600 / 350) };

/** Resistance of a card to turning, per unit of mass. */
const INERTIA = (CARD.width ** 2 + CARD.height ** 2) / 12;
/** How much of a finger's push reaches the card on top, the one below it and so on. */
const GRIP = [0.9, 0.42, 0.2, 0.09, 0.04];
/** What the table takes from every moving card, per second. */
const FRICTION = { slide: 26, turn: 14, drag: 3 };
const FASTEST = 60;

export interface Point {
  x: number;
  y: number;
}
export interface HeapCard extends Point {
  /** In radians, clockwise. */
  angle: number;
  vx: number;
  vy: number;
  spin: number;
}

/** A tidy mess that is the same on the server and in the browser. */
export const heapOf = (count: number): HeapCard[] =>
  Array.from({ length: count }, (_, index) => {
    const reach = Math.sqrt((index + 0.5) / count);
    const turn = index * 2.39996;
    return {
      x: TABLE.width / 2 + 2.3 * reach * Math.cos(turn),
      y: TABLE.height / 2 + 1.5 * reach * Math.sin(turn),
      angle: Math.sin(index * 12.9898) * 1.3,
      vx: 0,
      vy: 0,
      spin: 0,
    };
  });

export function covers(card: HeapCard, { x, y }: Point): boolean {
  const [dx, dy] = [x - card.x, y - card.y];
  const [cos, sin] = [Math.cos(card.angle), Math.sin(card.angle)];
  return (
    Math.abs(dx * cos + dy * sin) <= CARD.width / 2 &&
    Math.abs(dy * cos - dx * sin) <= CARD.height / 2
  );
}

/**
 * A finger slides from one point to another within `seconds`. It takes along what lies under it, the
 * card on top most of all. `cards` come from the bottom of the heap to its top.
 */
export function push(cards: readonly HeapCard[], from: Point, to: Point, seconds: number) {
  if (seconds <= 0) return;
  const limit = (value: number) => Math.max(-FASTEST, Math.min(FASTEST, value));
  const [fx, fy] = [limit((to.x - from.x) / seconds), limit((to.y - from.y) / seconds)];
  const touched = cards.filter((card) => covers(card, from)).reverse();
  touched.slice(0, GRIP.length).forEach((card, depth) => {
    const [ax, ay] = [from.x - card.x, from.y - card.y];
    const [vx, vy] = [card.vx - card.spin * ay, card.vy + card.spin * ax];
    const yielding = 1 / (1 + (ax * ax + ay * ay) / INERTIA);
    const [jx, jy] = [(fx - vx) * GRIP[depth]! * yielding, (fy - vy) * GRIP[depth]! * yielding];
    card.vx += jx;
    card.vy += jy;
    card.spin += (ax * jy - ay * jx) / INERTIA;
  });
}

const slowed = (speed: number, by: number) => Math.sign(speed) * Math.max(0, Math.abs(speed) - by);

/** Lets the cards slide on. Tells whether any of them still moves. */
export function slide(cards: readonly HeapCard[], seconds: number): boolean {
  const dt = Math.min(seconds, 0.05);
  let moving = false;
  for (const card of cards) {
    const speed = Math.hypot(card.vx, card.vy);
    const kept =
      speed && slowed(speed * Math.exp(-FRICTION.drag * dt), FRICTION.slide * dt) / speed;
    card.vx *= kept;
    card.vy *= kept;
    card.spin = slowed(card.spin * Math.exp(-FRICTION.drag * dt), FRICTION.turn * dt);
    card.x += card.vx * dt;
    card.y += card.vy * dt;
    card.angle += card.spin * dt;
    // The rim of the table stops a card before it gets out of reach.
    const [x, y] = [card.x, card.y];
    card.x = Math.max(0.7, Math.min(TABLE.width - 0.7, x));
    card.y = Math.max(1, Math.min(TABLE.height - 1, y));
    if (card.x !== x) card.vx *= -0.2;
    if (card.y !== y) card.vy *= -0.2;
    moving ||= Math.hypot(card.vx, card.vy) > 0.01 || Math.abs(card.spin) > 0.01;
  }
  return moving;
}
