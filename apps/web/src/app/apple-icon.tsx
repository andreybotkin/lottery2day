import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** The icon for home screens, which do not accept SVG. */
export default function AppleIcon() {
  return new ImageResponse(
    <svg width={512} height={512} viewBox="0 0 64 64">
      <rect width={64} height={64} fill="#7d2fa0" />
      {[0, 45, 90, 135].map((angle) => (
        <ellipse
          key={angle}
          cx={32}
          cy={32}
          rx={25}
          ry={11}
          fill="none"
          stroke="#e9d3f5"
          strokeWidth={1.6}
          transform={`rotate(${angle} 32 32)`}
        />
      ))}
      <circle cx={32} cy={32} r={6} fill="#fff" />
    </svg>,
    size,
  );
}
