"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, type PointerEvent, type MouseEvent } from "react";
import { rosette } from "@/shared/lib/guilloche";
import { CARD, heapOf, push, slide, TABLE, type HeapCard, type Point } from "./heap";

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
  onTake: (card: number, from: Departure) => void;
}

/** A finger that moves less than this, in pixels, taps. */
const TAP = 7;
const BACK = rosette(Array<number>(10).fill(0.1), { radius: 100, petals: 12 });

const placed = ({ x, y, angle }: HeapCard) =>
  `translate(${x.toFixed(3)}em,${y.toFixed(3)}em) rotate(${angle.toFixed(4)}rad)`;

/** Cards face down in a heap. A finger pushes them apart, and a tap takes the one on top. */
export function CardHeap({ count, taken, onTake }: CardHeapProps) {
  const t = useTranslations("play.tarot");
  const table = useRef<HTMLDivElement>(null);
  const cards = useRef<HeapCard[]>(null);
  const finger = useRef<{ at: Point; time: number; start: Point; drags: boolean; isDown: boolean }>(
    null,
  );
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const heap = () => (cards.current ??= heapOf(count));

  const run = () => {
    if (frame.current) return;
    let before = performance.now();
    frame.current = requestAnimationFrame(function next(now) {
      const moving = slide(heap(), (now - before) / 1000);
      before = now;
      heap().forEach((card, index) => {
        const element = table.current?.querySelector<HTMLElement>(`[data-card="${index}"]`);
        if (element) element.style.transform = placed(card);
      });
      frame.current = moving ? requestAnimationFrame(next) : 0;
    });
  };

  const pointOf = (event: PointerEvent): Point => {
    const box = table.current!.getBoundingClientRect();
    const unit = box.width / TABLE.width;
    return { x: (event.clientX - box.left) / unit, y: (event.clientY - box.top) / unit };
  };

  const touch = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    const start = { x: event.clientX, y: event.clientY };
    finger.current = {
      at: pointOf(event),
      time: event.timeStamp,
      start,
      drags: false,
      isDown: true,
    };
  };
  const drag = (event: PointerEvent) => {
    const held = finger.current;
    if (!held?.isDown || !event.isPrimary) return;
    if (!held.drags) {
      const moved = Math.hypot(event.clientX - held.start.x, event.clientY - held.start.y);
      if (moved < TAP) return;
      held.drags = true;
      // From now on the table hears of the finger, and the card under it is not clicked.
      table.current?.setPointerCapture(event.pointerId);
    }
    const at = pointOf(event);
    const loose = heap().filter((_, index) => !taken.includes(index));
    push(loose, held.at, at, Math.max(4, event.timeStamp - held.time) / 1000);
    held.at = at;
    held.time = event.timeStamp;
    run();
  };
  const release = () => {
    if (finger.current) finger.current.isDown = false;
  };

  const take = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    // Some browsers click after a drag as well. A keyboard clicks without any finger.
    if (event.detail > 0 && finger.current?.drags) return;
    const card = heap()[index]!;
    const box = table.current!.getBoundingClientRect();
    const unit = box.width / TABLE.width;
    onTake(index, {
      x: box.left + card.x * unit,
      y: box.top + card.y * unit,
      width: CARD.width * unit,
      angle: card.angle,
    });
  };

  return (
    <div className="card-table">
      <div
        ref={table}
        className="card-heap"
        onPointerDown={touch}
        onPointerMove={drag}
        onPointerUp={release}
        onPointerCancel={release}
      >
        {heapOf(count).map((card, index) =>
          taken.includes(index) ? null : (
            <button
              key={index}
              type="button"
              data-card={index}
              className="heap-card"
              style={{ transform: placed(card) }}
              aria-label={t("card", { number: index + 1 })}
              onClick={(event) => take(event, index)}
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
