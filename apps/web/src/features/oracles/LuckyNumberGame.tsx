import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useConfirmed } from "@/features/age/store";
import { readLuckyNumber } from "./domain/personal";
import { DrumLock, type DrumLockHandle } from "./DrumLock";
import type { GameProps } from "./game";
import { useShake } from "./useShake";

export function LuckyNumberGame({ forecast, onReading }: GameProps) {
  const t = useTranslations("play.lucky_number");
  const lock = useRef<DrumLockHandle>(null);
  const [round, setRound] = useState(0);
  const [isTouched, setIsTouched] = useState(false);
  // The age gate covers the page, but a phone could be shaken behind it.
  const isAdult = useConfirmed() === true;
  const { armed, motion, arm } = useShake(isAdult);

  const spin = () => {
    lock.current?.spinAll();
    // Safari lets a page feel the phone only after a tap.
    if (!armed) void arm();
  };
  const startOver = () => {
    setRound(round + 1);
    setIsTouched(false);
    onReading(null);
  };
  return (
    <>
      <p className="font-display text-2xl">
        {t("label")}
        <span className="mt-1 block font-sans text-base text-soft">
          {armed ? t("shake") : t("turn")}
        </span>
      </p>
      <DrumLock
        key={round}
        ref={lock}
        digits={forecast}
        isShakable={armed}
        motion={motion}
        onTurn={() => {
          setIsTouched(true);
          onReading(null);
        }}
        onRest={({ digits, mine }) => onReading(readLuckyNumber(digits, mine))}
      />
      <div className="flex flex-wrap gap-3">
        <button type="button" className="button-primary max-lg:flex-1" onClick={spin}>
          {t("spin")}
        </button>
        <button
          type="button"
          className="button-quiet max-lg:flex-1"
          disabled={!isTouched}
          onClick={startOver}
        >
          {t("reset")}
        </button>
      </div>
    </>
  );
}
