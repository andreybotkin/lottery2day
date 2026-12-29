import { useTranslations } from "next-intl";
import { useState } from "react";
import { DigitInput } from "./DigitInput";
import { consultBirthday, parseBirthday, planetOf } from "./domain/personal";
import type { GameProps } from "./game";

const TYPED_DIGITS = 8;

export function BirthdayGame({ draw, latestBirthday, onReading }: GameProps) {
  const t = useTranslations();
  const [typed, setTyped] = useState("");
  const type = (value: string) => {
    setTyped(value);
    onReading(null);
  };

  const isComplete = typed.length === TYPED_DIGITS;
  const bornOn = parseBirthday(typed);
  const isAdult = bornOn !== null && bornOn <= latestBirthday;
  const note = () => {
    if (!isComplete) return t("play.birthday.order");
    if (!bornOn) return t("play.birthday.wrong");
    if (!isAdult) return t("play.birthday.young");
    const { day, planet, number } = planetOf(bornOn);
    return t("play.birthday.planet", {
      weekday: t(`weekdays.${day}`),
      planet: t(`steps.${planet}`),
      number,
    });
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (isAdult) onReading(consultBirthday(bornOn, draw));
      }}
    >
      <DigitInput
        label={t("play.birthday.label")}
        value={typed}
        onChange={type}
        groups={[
          { name: t("play.birthday.day"), length: 2 },
          { name: t("play.birthday.month"), length: 2 },
          { name: t("play.birthday.year"), length: 4 },
        ]}
        from="left"
        isWrong={isComplete && !isAdult}
        note={note()}
      />
      <button type="submit" className="button-primary max-lg:w-full" disabled={!isAdult}>
        {t("play.ask")}
      </button>
    </form>
  );
}
