import type { CSSProperties } from "react";

/** Cells of a 3 × 3 grid that carry a pip, for each face. */
const PIPS: Record<number, readonly number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

/** Where each face sits on the cube, as rotations around X and Y. */
const FACES: Record<number, readonly [number, number]> = {
  1: [0, 0],
  2: [0, 90],
  3: [90, 0],
  4: [-90, 0],
  5: [0, -90],
  6: [0, 180],
};

export function Die({ value, order = 0 }: { value: number; order?: number }) {
  const [x, y] = FACES[value] ?? [0, 0];
  const turned = { "--x": `${-x}deg`, "--y": `${-y}deg`, "--order": order } as CSSProperties;
  return (
    <span className="die block" role="img" aria-label={String(value)}>
      <span className="die-cube block" style={turned}>
        <DieFaces />
      </span>
    </span>
  );
}

/** The six sides of a cube with an edge of --size. */
export function DieFaces() {
  return (
    <>
      {Object.entries(FACES).map(([face, [faceX, faceY]]) => (
        <span
          key={face}
          className="die-face"
          style={{
            transform: `rotateX(${faceX}deg) rotateY(${faceY}deg) translateZ(calc(var(--size) / 2))`,
          }}
        >
          {PIPS[Number(face)]?.map((cell) => (
            <span
              key={cell}
              className="die-pip"
              style={{ gridArea: `${Math.ceil(cell / 3)} / ${((cell - 1) % 3) + 1}` }}
            />
          ))}
        </span>
      ))}
    </>
  );
}
