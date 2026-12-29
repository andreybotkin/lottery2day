/*
 * Cards on a table, seen from above. x runs to the right and y down, as on the screen. The unit is a
 * tenth of the width of the table.
 */
export const TABLE = { width: 10, height: 8.4 };
export const CARD = { width: 2, height: 2 * (600 / 350) };

/** Resistance of a card to turning, per unit of mass. */
const INERTIA = (CARD.width ** 2 + CARD.height ** 2) / 12;
/** How much of a finger's push reaches the card on top, the one below it and so on. */
const PRESS = [0.9, 0.42, 0.2, 0.09, 0.04];
/** What the table takes from every moving card, per second. */
const FRICTION = { slide: 16, turn: 12, drag: 2.5 };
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
      y: 3.5 + 1.5 * reach * Math.sin(turn),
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

const turned = ({ x, y }: Point, angle: number): Point => ({
  x: x * Math.cos(angle) - y * Math.sin(angle),
  y: x * Math.sin(angle) + y * Math.cos(angle),
});

/** The point of a card that lies under a finger, as seen by the card. */
export const gripOn = (card: HeapCard, { x, y }: Point): Point =>
  turned({ x: x - card.x, y: y - card.y }, -card.angle);

/**
 * Takes a card along by its grip, which stays exactly under the finger. The rest of the card trails
 * behind and swings round.
 */
export function carry(card: HeapCard, grip: Point, to: Point, seconds: number) {
  const arm = turned(grip, card.angle);
  const [dx, dy] = [to.x - card.x - arm.x, to.y - card.y - arm.y];
  const turn = (arm.x * dy - arm.y * dx) / (arm.x ** 2 + arm.y ** 2 + INERTIA);
  card.angle += Math.max(-0.6, Math.min(0.6, turn));
  const after = turned(grip, card.angle);
  const [x, y] = [to.x - after.x, to.y - after.y];
  const limit = (value: number) => Math.max(-FASTEST, Math.min(FASTEST, value));
  // Fingers jitter, so the speed at which it is let go is an average of the last few readings.
  card.vx = 0.5 * card.vx + 0.5 * limit((x - card.x) / seconds);
  card.vy = 0.5 * card.vy + 0.5 * limit((y - card.y) / seconds);
  card.spin = 0.5 * card.spin + 0.5 * Math.max(-8, Math.min(8, turn / seconds));
  card.x = x;
  card.y = y;
}

/**
 * A finger slides from one point to another within `seconds`. It takes along what lies under it, the
 * card on top most of all. `cards` come from the bottom of the heap to its top. Through a card that
 * the finger already holds, only a part of its `force` arrives.
 */
export function push(
  cards: readonly HeapCard[],
  from: Point,
  to: Point,
  seconds: number,
  force = 1,
) {
  if (seconds <= 0) return;
  const limit = (value: number) => Math.max(-FASTEST, Math.min(FASTEST, value));
  const [fx, fy] = [limit((to.x - from.x) / seconds), limit((to.y - from.y) / seconds)];
  const touched = cards.filter((card) => covers(card, from)).reverse();
  touched.slice(0, PRESS.length).forEach((card, depth) => {
    const share = PRESS[depth]! * force;
    const [ax, ay] = [from.x - card.x, from.y - card.y];
    const [vx, vy] = [card.vx - card.spin * ay, card.vy + card.spin * ax];
    const yielding = 1 / (1 + (ax * ax + ay * ay) / INERTIA);
    const [jx, jy] = [(fx - vx) * share * yielding, (fy - vy) * share * yielding];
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
    // A card that slides over the rim of the table comes back, so none gets out of reach.
    const outX = card.x - Math.max(0.7, Math.min(TABLE.width - 0.7, card.x));
    const outY = card.y - Math.max(1, Math.min(TABLE.height - 1, card.y));
    if (outX) card.vx *= 0.7;
    if (outY) card.vy *= 0.7;
    const back = 1 - Math.exp(-16 * dt);
    card.x -= Math.abs(outX) < 0.01 ? outX : outX * back;
    card.y -= Math.abs(outY) < 0.01 ? outY : outY * back;
    moving ||=
      Math.hypot(card.vx, card.vy) > 0.01 ||
      Math.abs(card.spin) > 0.01 ||
      Math.hypot(outX, outY) > 0.01;
  }
  return moving;
}
