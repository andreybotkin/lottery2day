import { useTranslations } from "next-intl";
import { useState } from "react";
import { DigitInput } from "./DigitInput";
import { consultLuckyNumber } from "./domain/personal";
import { NUMBER_DIGITS } from "./domain/reading";
import type { GameProps } from "./game";

const PLACES = [{ length: NUMBER_DIGITS }];

export function LuckyNumberGame({ forecast, onReading }: GameProps) {
  const t = useTranslations("play");
  const [typed, setTyped] = useState("");
  const type = (value: string) => {
    setTyped(value);
    onReading(null);
  };
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (typed) onReading(consultLuckyNumber(typed, forecast));
      }}
    >
      <DigitInput
        label={t("lucky_number.label")}
        value={typed}
        onChange={type}
        groups={PLACES}
        from="right"
        note={
          typed.length < NUMBER_DIGITS &&
          t("open", { count: NUMBER_DIGITS - Math.max(1, typed.length) })
        }
      />
      <button type="submit" className="button-primary max-lg:w-full" disabled={!typed}>
        {t("ask")}
      </button>
    </form>
  );
}
