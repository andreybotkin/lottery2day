export const ORACLES = ["lucky_number", "tarot", "dice", "siam_si", "birthday", "dream"] as const;
export type OracleKind = (typeof ORACLES)[number];

export const NUMBER_DIGITS = 6;

/** A part of the number: `symbol` names what it comes from and `digits` is what it adds. */
export interface Step {
  symbol: string;
  digits: string;
  detail: string;
}

/** A six-digit number and where it comes from. The steps, put together, are the number. */
export interface Reading {
  kind: OracleKind;
  steps: readonly Step[];
  number: string;
}

/**
 * Writes the signs down one after another, so that everybody can find them in the number. Where they
 * have fewer than six digits, the main forecast keeps the places before them.
 */
export function readSigns(kind: OracleKind, signs: readonly Step[], forecast: string): Reading {
  const missing = NUMBER_DIGITS - signs.reduce((sum, { digits }) => sum + digits.length, 0);
  const steps =
    missing > 0
      ? [{ symbol: "forecast", digits: forecast.slice(0, missing), detail: "" }, ...signs]
      : signs;
  return { kind, steps, number: steps.map(({ digits }) => digits).join("") };
}

/** Two digits, as on a ticket: 7 is 07. */
export const inTwoDigits = (value: number) => String(value).padStart(2, "0");

/** Adds the digits up again and again until one is left. */
export const digitalRoot = (value: number) => (value === 0 ? 0 : 1 + ((value - 1) % 9));
