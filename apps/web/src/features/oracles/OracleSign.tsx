import Image from "next/image";
import { CupPicture } from "./CupPicture";
import { CUP_FRAME } from "./drawing";
import { Die } from "./Die";
import type { OracleKind } from "./domain/reading";

/** A small object that stands for an oracle on the overview. */
export function OracleSign({ kind }: { kind: OracleKind }) {
  switch (kind) {
    case "tarot":
      return (
        <span className="flex -space-x-7">
          {(["moon", "star", "sun"] as const).map((card, index) => (
            <Image
              key={card}
              src={`/tarot/${card}.webp`}
              alt=""
              width={58}
              height={100}
              className="rounded-md"
              style={{ transform: `rotate(${(index - 1) * 9}deg)` }}
            />
          ))}
        </span>
      );
    case "dice":
      return (
        <span className="flex gap-3">
          <Die value={5} />
          <Die value={2} order={1} />
        </span>
      );
    case "siam_si":
      return <SiamSiCup />;
    case "lucky_number":
      return <span className="numerals text-7xl text-day">7</span>;
    case "birthday":
      return <Planet />;
    case "dream":
      return <DreamMoon />;
  }
}

/** The full cup of the Siam Si page, cut out of its scene. */
function SiamSiCup() {
  return (
    <svg viewBox={CUP_FRAME} aria-hidden className="h-28">
      <CupPicture />
    </svg>
  );
}

function Planet() {
  return (
    <svg viewBox="0 0 140 100" aria-hidden className="h-24">
      <circle cx={70} cy={50} r={30} className="fill-day" />
      <path
        d="M41 58C16 70 8 78 12 82c7 7 48-8 82-27s39-33 32-38c-4-3-14-1-28 5"
        className="fill-none stroke-engraving"
        strokeWidth={6}
        strokeLinecap="round"
      />
    </svg>
  );
}

function DreamMoon() {
  return (
    <svg viewBox="0 0 120 100" aria-hidden className="h-24">
      <path d="M72 12a40 40 0 1 0 30 62A34 34 0 0 1 72 12z" className="fill-day" />
      <path
        d="M92 14l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM108 44l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"
        className="fill-engraving"
      />
    </svg>
  );
}
