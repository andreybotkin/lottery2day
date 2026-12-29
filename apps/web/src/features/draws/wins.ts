import type { Prize, WinningNumbers } from "@/shared/api/types";

/** The digits of a ticket that a prize looks at. All other prizes look at the whole number. */
const PART: Partial<Record<Prize, (number: string) => string>> = {
  front3: (number) => number.slice(0, 3),
  last3: (number) => number.slice(-3),
  last2: (number) => number.slice(-2),
};

export interface Win {
  heldOn: string;
  prizes: readonly Prize[];
}

/** The draws in which `number` would have won something. */
export const winsOf = (number: string, draws: readonly WinningNumbers[]): Win[] =>
  draws.flatMap(({ held_on, prizes }) => {
    const won = (Object.keys(prizes) as Prize[]).filter((prize) =>
      prizes[prize]?.includes(PART[prize]?.(number) ?? number),
    );
    return won.length > 0 ? [{ heldOn: held_on, prizes: won }] : [];
  });
