"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, type PointerEvent, type MouseEvent } from "react";
import { rosette } from "@/shared/lib/guilloche";
import { CARD, carry, gripOn, heapOf, push, slide, TABLE, type HeapCard, type Point } from "./heap";

/** A card on its way out of the heap, as it lay on the screen. */
export interface Departure {
  x: number;
  y: number;
  width: number;
  /** In radians. */
  angle: number;
}

interface CardHeapProps {
  count: number;
  /** The cards that have left the heap. */
  taken: readonly number[];
  /** A card was tapped or, if there is a point on the screen, carried out of the heap to there. */
  onTake: (card: number, from: Departure, to?: Point) => void;
  /** A card is in the visitor's hand, or no longer. */
  onHold: (isHeld: boolean) => void;
}

/** What a finger does between touching the table and leaving it, in pixels and milliseconds. */
interface Touch {
  id: number;
  start: Point;
  startedAt: number;
  at: Point;
  time: number;
  card: number | null;
  /** Where on its card the finger is, once it carries the card. */
  grip: Point | null;
  drags: boolean;
}

/** A finger that moves less than this taps. A quick one may slip farther. */
const TAP = { still: 9, quick: 26, quickMs: 240 };
/** A finger that rests this long before it leaves throws nothing. */
const HELD_MS = 80;
/** Browsers send a click after a touch that has already been answered. */
const ECHO_MS = 600;
const BACK = rosette(Array<number>(10).fill(0.1), { radius: 100, petals: 12 });

const placed = ({ x, y, angle }: HeapCard) =>
  `translate(${x.toFixed(3)}em,${y.toFixed(3)}em) rotate(${angle.toFixed(4)}rad)`;

/**
 * Cards face down in a heap. A finger carries the card it touches and drags the ones below along. A
 * tap takes a card, and so does carrying it out of the heap at the top.
 */
export function CardHeap({ count, taken, onTake, onHold }: CardHeapProps) {
  const t = useTranslations("play.tarot");
  const table = useRef<HTMLDivElement>(null);
  const cards = useRef<HeapCard[]>(null);
  /** The numbers of the cards from the bottom of the heap to its top. */
  const order = useRef<number[]>(null);
  const finger = useRef<Touch>(null);
  const answeredAt = useRef(-Infinity);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const heap = () => (cards.current ??= heapOf(count));
  const stack = () => (order.current ??= heap().map((_, index) => index));
  const lying = () => {
    const held = finger.current?.grip ? finger.current.card : null;
    return stack()
      .filter((index) => index !== held && !taken.includes(index))
      .map((index) => heap()[index]!);
  };

  const paint = () => {
    stack().forEach((index, height) => {
      const element = table.current?.querySelector<HTMLElement>(`[data-card="${index}"]`);
      if (!element) return;
      element.style.transform = placed(heap()[index]!);
      element.style.zIndex = String(height);
    });
  };
  const run = () => {
    if (frame.current) return;
    let before = performance.now();
    frame.current = requestAnimationFrame(function next(now) {
      const moves = slide(lying(), Math.max(0, now - before) / 1000);
      before = now;
      paint();
      frame.current = moves || finger.current?.drags ? requestAnimationFrame(next) : 0;
    });
  };

  const box = () => table.current!.getBoundingClientRect();
  const onTable = ({ x, y }: Point): Point => {
    const { left, top, width } = box();
    return { x: ((x - left) * TABLE.width) / width, y: ((y - top) * TABLE.width) / width };
  };
  const take = (index: number, to?: Point) => {
    const card = heap()[index]!;
    const { left, top, width } = box();
    const unit = width / TABLE.width;
    const from = { x: left + card.x * unit, y: top + card.y * unit };
    onTake(index, { ...from, width: CARD.width * unit, angle: card.angle }, to);
  };

  const touch = (event: PointerEvent<HTMLDivElement>) => {
    if (finger.current || event.button !== 0) return;
    // From now on the table hears of the finger, wherever it goes.
    event.currentTarget.setPointerCapture(event.pointerId);
    const under = (event.target as Element).closest<HTMLElement>("[data-card]");
    const start = { x: event.clientX, y: event.clientY };
    finger.current = {
      id: event.pointerId,
      start,
      startedAt: event.timeStamp,
      at: start,
      time: event.timeStamp,
      card: under ? Number(under.dataset.card) : null,
      grip: null,
      drags: false,
    };
  };
  const drag = (event: PointerEvent) => {
    const held = finger.current;
    if (held?.id !== event.pointerId) return;
    const to = { x: event.clientX, y: event.clientY };
    if (!held.drags) {
      if (Math.hypot(to.x - held.start.x, to.y - held.start.y) < TAP.still) return;
      held.drags = true;
      if (held.card !== null) {
        const { card } = held;
        held.grip = gripOn(heap()[card]!, onTable(held.start));
        order.current = [...stack().filter((index) => index !== card), card];
        onHold(true);
      }
    }
    const seconds = Math.max(4, event.timeStamp - held.time) / 1000;
    const [before, after] = [onTable(held.at), onTable(to)];
    push(lying(), before, after, seconds, held.grip ? 0.45 : 1);
    if (held.grip) carry(heap()[held.card!]!, held.grip, after, seconds);
    held.at = to;
    held.time = event.timeStamp;
    run();
  };
  const letGo = (event: PointerEvent) => {
    const held = finger.current;
    if (held?.id !== event.pointerId) return;
    finger.current = null;
    answeredAt.current = event.timeStamp;
    const { card, start, at } = held;
    if (held.grip) onHold(false);
    if (card === null || event.type === "pointercancel") return;
    const way = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    const isQuick = event.timeStamp - held.startedAt < TAP.quickMs;
    if (way < (isQuick ? TAP.quick : TAP.still)) return take(card);
    if (at.y < box().top) return take(card, at);
    if (event.timeStamp - held.time > HELD_MS) {
      Object.assign(heap()[card]!, { vx: 0, vy: 0, spin: 0 });
    }
  };
  /** For keyboards and screen readers. Fingers and mice have been answered before. */
  const click = (event: MouseEvent, index: number) => {
    if (event.timeStamp - answeredAt.current > ECHO_MS) take(index);
  };

  return (
    <div className="card-table">
      <div
        ref={table}
        className="card-heap"
        onPointerDown={touch}
        onPointerMove={drag}
        onPointerUp={letGo}
        onPointerCancel={letGo}
      >
        {heapOf(count).map((card, index) =>
          taken.includes(index) ? null : (
            <button
              key={index}
              type="button"
              data-card={index}
              className="heap-card"
              style={{ transform: placed(card), zIndex: index }}
              aria-label={t("card", { number: index + 1 })}
              onClick={(event) => click(event, index)}
            >
              <CardBack />
            </button>
          ),
        )}
      </div>
    </div>
  );
}

/** The engraving on the back of every card, drawn once for all of them. */
export function CardBackPattern() {
  return (
    <svg aria-hidden className="absolute h-0 w-0">
      <symbol id="card-back" viewBox="-100 -100 200 200">
        {BACK.map((path, index) => (
          <path key={index} d={path} fill="none" stroke="currentColor" strokeWidth={1.4} />
        ))}
      </symbol>
    </svg>
  );
}

/** Needs a CardBackPattern on the page. */
export function CardBack() {
  return (
    <svg aria-hidden className="w-4/5 text-on-day">
      <use href="#card-back" />
    </svg>
  );
}
