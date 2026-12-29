"use client";

import { useEffect, useMemo, useRef, type PointerEvent, type ReactNode } from "react";
import type { HistoryEntry } from "@/shared/api/types";
import { layOutRings, nearest } from "./rings";

/** How far from a mark a finger may land, as a share of the radius. */
const REACH = 0.12;

interface RingChartProps {
  entries: readonly HistoryEntry[];
  nextDraw: string;
  /** Draws after this index have not happened yet in the replay. */
  shown: number;
  selected: number;
  onSelect: (index: number) => void;
  label: string;
  children: ReactNode;
}

/** Thirty years of draws as rings of a tree: a ring is a year, a mark is a draw. */
export function RingChart(props: RingChartProps) {
  const { entries, nextDraw, shown, selected, onSelect, label, children } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const rings = useMemo(
    () => layOutRings(entries[0]?.held_on ?? nextDraw, nextDraw),
    [entries, nextDraw],
  );
  const marks = useMemo(() => entries.map((entry) => rings.place(entry.held_on)), [entries, rings]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const draw = () => {
      const size = element.clientWidth;
      const density = window.devicePixelRatio || 1;
      element.width = element.height = Math.round(size * density);
      context.setTransform(density, 0, 0, density, (size / 2) * density, (size / 2) * density);
      context.clearRect(-size / 2, -size / 2, size, size);
      const radius = size / 2;
      const dot = Math.max(1, size / 420);
      const styles = getComputedStyle(element);
      const [day, soft, rule] = ["--mark-hit", "--mark-miss", "--mark-ring"].map((name) =>
        styles.getPropertyValue(name),
      ) as [string, string, string];

      const circle = (x: number, y: number, r: number) => {
        context.beginPath();
        context.arc(x * radius, y * radius, r, 0, 2 * Math.PI);
      };

      context.lineWidth = 0.6;
      context.strokeStyle = rule;
      for (const year of rings.years) {
        circle(0, 0, rings.radiusOf(year) * radius);
        context.stroke();
      }
      entries.slice(0, shown + 1).forEach(({ outcome }, index) => {
        const mark = marks[index]!;
        if (outcome === "miss") {
          context.fillStyle = soft;
          circle(mark.x, mark.y, dot);
          context.fill();
        } else if (outcome === "close") {
          context.strokeStyle = day;
          context.lineWidth = dot * 1.3;
          circle(mark.x, mark.y, dot * 2.7);
          context.stroke();
        } else {
          context.fillStyle = day;
          circle(mark.x, mark.y, dot * 4.4);
          context.fill();
        }
      });
      const chosen = marks[selected];
      if (chosen) {
        context.strokeStyle = soft;
        context.lineWidth = 2;
        circle(chosen.x, chosen.y, dot * 7.5);
        context.stroke();
      }
    };

    draw();
    const resize = new ResizeObserver(draw);
    resize.observe(element);
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", draw);
    return () => {
      resize.disconnect();
      scheme.removeEventListener("change", draw);
    };
  }, [entries, marks, rings, selected, shown]);

  const select = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const point = {
      x: ((event.clientX - box.left) / box.width) * 2 - 1,
      y: ((event.clientY - box.top) / box.height) * 2 - 1,
    };
    const index = nearest(marks.slice(0, shown + 1), point, REACH);
    if (index !== null) onSelect(index);
  };

  const next = rings.place(nextDraw);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-2xl">
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        onPointerMove={select}
        onPointerDown={select}
        className="ring-colors h-full w-full touch-pan-y"
      />
      <span
        aria-hidden
        className="absolute size-3 -translate-1/2 rounded-full border-2 border-day motion-safe:animate-ping"
        style={{ left: `${(next.x + 1) * 50}%`, top: `${(next.y + 1) * 50}%` }}
      />
      <div className="pointer-events-none absolute inset-[33%] flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}
