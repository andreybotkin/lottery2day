import { expect, it } from "vitest";
import { covers, heapOf, push, slide, TABLE, type HeapCard } from "@/features/oracles/heap";

const lying = (x: number, y: number): HeapCard => ({ x, y, angle: 0, vx: 0, vy: 0, spin: 0 });

/** A finger that moves in small steps for a quarter of a second, then lets the cards slide. */
function drag(cards: readonly HeapCard[], from: number, to: number, y: number) {
  const at = (step: number) => ({ x: from + ((to - from) * step) / 15, y });
  for (let step = 0; step < 15; step++) {
    push(cards, at(step), at(step + 1), 1 / 60);
    slide(cards, 1 / 60);
  }
  let frames = 0;
  while (slide(cards, 1 / 60) && frames < 600) frames++;
  return frames;
}

it("a finger takes the card on top along and leaves the one below behind", () => {
  const [below, top] = [lying(3, 4), lying(3, 4)];
  const frames = drag([below, top], 3, 7, 4);
  expect(top.x).toBeGreaterThan(5.5);
  expect(below.x).toBeLessThan(top.x - 1);
  expect(frames).toBeLessThan(120);
});

it("a card that is pushed off its middle turns", () => {
  const card = lying(3, 4);
  drag([card], 3, 5, 5.3);
  // The finger is below the middle and moves to the right, so the card turns against the clock.
  expect(card.angle).toBeLessThan(-0.1);
});

it("a finger beside the cards moves nothing", () => {
  const card = lying(2, 4);
  drag([card], 6, 9, 4);
  expect(card).toEqual(lying(2, 4));
});

it("no card can be pushed off the table", () => {
  const cards = heapOf(22);
  for (let round = 0; round < 12; round++) drag(cards, 5, round % 2 ? 0 : 10, 2 + (round % 5));
  for (const { x, y } of cards) {
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(TABLE.width);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(TABLE.height);
  }
});

it("a card covers what lies under it, also when it is turned", () => {
  const card = { ...lying(5, 5), angle: Math.PI / 2 };
  expect(covers(card, { x: 6.5, y: 5 })).toBe(true);
  expect(covers(card, { x: 5, y: 6.5 })).toBe(false);
});
