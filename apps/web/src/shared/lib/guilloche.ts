/**
 * Guilloche rosettes, the engraved curves that protect tickets and banknotes.
 *
 * The ten digits sit around the circle. Where a digit is more likely than chance the rosette
 * bulges, where it is less likely it pulls in. Every forecast therefore prints its own pattern.
 */

const DIGITS = 10;
const EMPHASIS = 3.2;
const MAX_BULGE = 0.45;

interface RosetteOptions {
  radius: number;
  curves?: number;
  points?: number;
  petals?: number;
}

export function rosette(
  probabilities: readonly number[],
  { radius, curves = 8, points = 90, petals = 10 }: RosetteOptions,
): string[] {
  return Array.from({ length: curves }, (_, curve) => {
    const depth = curve / (curves - 1);
    const base = radius * (0.3 + 0.52 * depth);
    const phase = curve * (Math.PI / 4);
    const vertices = Array.from({ length: points }, (_, index) => {
      const angle = (index / points) * 2 * Math.PI;
      const wave = 0.1 * radius * Math.sin(petals * angle + phase);
      const distance = base * (1 + bulge(probabilities, angle)) + wave;
      const x = distance * Math.sin(angle);
      const y = -distance * Math.cos(angle);
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    return `M${vertices.join("L")}Z`;
  });
}

/** Relative deviation from chance at an angle, eased between neighbouring digits. */
export function bulge(probabilities: readonly number[], angle: number): number {
  const position = (angle / (2 * Math.PI)) * DIGITS;
  const index = Math.floor(position) % DIGITS;
  const blend = (1 - Math.cos((position - Math.floor(position)) * Math.PI)) / 2;
  const from = probabilities[index] ?? 1 / DIGITS;
  const to = probabilities[(index + 1) % DIGITS] ?? 1 / DIGITS;
  const deviation = (from * (1 - blend) + to * blend) * DIGITS - 1;
  return Math.max(-MAX_BULGE, Math.min(MAX_BULGE, deviation * EMPHASIS));
}

/** Parallel waves that fill the background of a ticket. */
export function waves(width: number, height: number, lines: number): string[] {
  const steps = 48;
  return Array.from({ length: lines }, (_, line) => {
    const y = (line / (lines - 1)) * height;
    const points = Array.from({ length: steps + 1 }, (_, step) => {
      const x = (step / steps) * width;
      const sway =
        Math.sin((x / width) * 3 * Math.PI + line * 0.22) * 14 +
        Math.sin((x / width) * 7 * Math.PI - line * 0.35) * 5;
      return `${x.toFixed(0)} ${(y + sway).toFixed(1)}`;
    });
    return `M${points.join("L")}`;
  });
}
