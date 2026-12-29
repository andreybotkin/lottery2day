"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { formatDay } from "@/shared/lib/dates";
import { Disclaimer } from "@/shared/ui/Disclaimer";
import { BirthdayGame } from "./BirthdayGame";
import { DiceGame } from "./DiceGame";
import type { OracleKind, Reading } from "./domain/reading";
import { DreamGame } from "./DreamGame";
import type { GameProps } from "./game";
import { LuckyNumberGame } from "./LuckyNumberGame";
import { ReadingNumber } from "./ReadingNumber";
import { SiamSiGame } from "./SiamSiGame";
import { TarotGame } from "./TarotGame";

const GAMES: Record<OracleKind, ComponentType<GameProps>> = {
  lucky_number: LuckyNumberGame,
  birthday: BirthdayGame,
  dream: DreamGame,
  tarot: TarotGame,
  dice: DiceGame,
  siam_si: SiamSiGame,
};
/** Time to look at the last sign before the page moves on to the number. */
const LOOK_MS: Partial<Record<OracleKind, number>> = { tarot: 1900, dice: 1400, siam_si: 1400 };

type OracleTableProps = Omit<GameProps, "onReading"> & { kind: OracleKind };

/** Where a visitor asks an oracle. The number is worked out here, and no answer is sent anywhere. */
export function OracleTable({ kind, ...question }: OracleTableProps) {
  const t = useTranslations("play");
  const locale = useLocale();
  const [reading, setReading] = useState<Reading | null>(null);
  const [copied, setCopied] = useState(false);
  const result = useRef<HTMLElement>(null);

  // On a phone the number lies below the fold.
  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(
      () => result.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
      LOOK_MS[reading.kind] ?? 0,
    );
    return () => clearTimeout(timer);
  }, [reading]);

  const show = (next: Reading | null) => {
    setReading(next);
    setCopied(false);
  };
  const copy = async (number: string) => {
    await navigator.clipboard.writeText(number);
    setCopied(true);
  };

  const Game = GAMES[kind];
  return (
    <div className="ticket grid overflow-clip max-lg:-mx-4 max-lg:rounded-none lg:grid-cols-[1fr_21rem]">
      <div className="space-y-5 p-4 lg:space-y-6 lg:p-8">
        <Game {...question} onReading={show} />
        <p className="max-w-[60ch] text-soft">{t(`${kind}.help`)}</p>
      </div>

      <aside
        ref={result}
        aria-live="polite"
        className="ticket-stub flex scroll-mb-20 flex-col gap-4 p-4 pt-6 lg:gap-5 lg:p-8"
      >
        <p className="text-soft">{t("result", { date: formatDay(question.draw, locale) })}</p>
        {reading ? (
          <>
            <ReadingNumber reading={reading} />
            <button type="button" className="button-quiet" onClick={() => copy(reading.number)}>
              {copied ? t("copied") : t("copy")}
            </button>
          </>
        ) : (
          <p aria-hidden className="numerals text-6xl text-engraving lg:text-5xl">
            ??????
          </p>
        )}
        <Disclaimer className="mt-auto text-sm text-soft" />
      </aside>
    </div>
  );
}
