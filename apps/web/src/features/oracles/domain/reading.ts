import { pick, type Random } from "./random";

export const ORACLES = ["lucky_number", "tarot", "dice", "siam_si", "birthday", "dream"] as const;
export type OracleKind = (typeof ORACLES)[number];

/** One visible step: `symbol` names what was used and `digits` what it stands for. */
export interface Step {
  symbol: string;
  digits: readonly number[];
  detail: string;
}

/** How an oracle got from the visitor's answer to a six-digit number. */
export interface Reading {
  kind: OracleKind;
  steps: readonly Step[];
  number: string;
}

/** For every position of the number, the probability of each digit. */
export type Consensus = readonly (readonly number[])[];

/**
 * How strongly the first mention of a digit pulls the number towards it. Repeats add less and less,
 * so that three signs with the same digit do not lead to six equal ones.
 */
const PULL = 1.1;

/** Blends the digits of the signs with the consensus forecast and draws a number. */
export function readSigns(
  kind: OracleKind,
  steps: readonly Step[],
  consensus: Consensus,
  random: Random,
): Reading {
  const mentions = Array<number>(10).fill(0);
  for (const digit of steps.flatMap((step) => step.digits)) mentions[digit]! += 1;
  const affinity = mentions.map((count) => Math.exp(PULL * Math.sqrt(count)));
  const number = consensus
    .map((row) =>
      pick(
        row.map((probability, digit) => probability * affinity[digit]!),
        random,
      ),
    )
    .join("");
  return { kind, steps, number };
}

export const digitsOf = (value: number): number[] => [...String(value)].map(Number);

/** Adds the digits up again and again until one is left. */
export const digitalRoot = (value: number) => (value === 0 ? 0 : 1 + ((value - 1) % 9));
