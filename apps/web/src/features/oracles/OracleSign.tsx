import Image from "next/image";
import type { OracleKind } from "@/shared/api/types";
import { LEANS } from "./cup";
import { Die } from "./Die";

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

function SiamSiCup() {
  return (
    <svg viewBox="0 0 120 130" aria-hidden className="h-28">
      {LEANS.map((angle, index) => (
        <g key={angle} transform={`rotate(${angle} 60 120)`}>
          <rect
            x={57}
            y={6 + (index % 3) * 9}
            width={6}
            height={90}
            rx={2}
            className="fill-engraving"
          />
          <rect x={57} y={6 + (index % 3) * 9} width={6} height={12} rx={2} className="fill-day" />
        </g>
      ))}
      <CupBody />
    </svg>
  );
}

/** The cup without its sticks, 120 wide and standing at 128. */
export function CupBody() {
  return (
    <>
      <path d="M28 58h64l-7 66a5 5 0 0 1-5 4H40a5 5 0 0 1-5-4z" className="fill-day" />
      <path d="M31 72h58M34 112h52" className="stroke-on-day" strokeWidth={3} />
    </>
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
