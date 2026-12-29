import { FULL_CUP, type DrawnStick } from "./drawing";

/** A full cup at rest. The names of its parts let a scene move them. */
export function CupPicture() {
  return (
    <>
      <path data-part="inside" d={FULL_CUP.inside} className="fill-day brightness-50" />
      <g data-part="sticks">
        {FULL_CUP.sticks.map((stick, index) => (
          <StickPicture key={index} drawn={stick} shade={(index * 5) % 3} />
        ))}
      </g>
      <path data-part="wall" d={FULL_CUP.wall} fillRule="evenodd" className="fill-day" />
      <path
        data-part="bands"
        d={FULL_CUP.bands}
        className="fill-none stroke-on-day"
        strokeWidth={3}
      />
    </>
  );
}

/** So many sticks of one colour would run into each other. */
const SHADES = ["100%", "82%", "64%"];

/** Without a drawing it stays empty until a scene fills it. */
export function StickPicture({ drawn, shade = 0 }: { drawn?: DrawnStick; shade?: number }) {
  return (
    <g strokeWidth={drawn?.width}>
      <path
        d={drawn?.body}
        style={{
          stroke: `color-mix(in oklab, var(--color-engraving) ${SHADES[shade]}, var(--color-day))`,
        }}
      />
      <path d={drawn?.dyed} className="stroke-day" />
    </g>
  );
}
