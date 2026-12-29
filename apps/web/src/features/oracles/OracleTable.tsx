"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { call } from "@/shared/api/client";
import type { DreamSymbol, OracleKind, Reading } from "@/shared/api/types";
import { formatDay } from "@/shared/lib/dates";
import { Digits } from "@/shared/ui/Digits";
import { Disclaimer } from "@/shared/ui/Disclaimer";
import type messages from "../../../messages/en.json";
import { ReadingSteps } from "./ReadingSteps";
import { SiamSiScene } from "./SiamSiScene";
import { TarotCards } from "./TarotCards";
import { useShake } from "./useShake";

const MAX_DREAMS = 3;
/** How long a stick of Siam Si is in the air. Its number shows once it lies on the floor. */
const FALL_MS = 1000;
/** How long the cards turn and the dice roll before the result deserves attention. */
const REVEAL_MS: Partial<Record<OracleKind, number>> = {
  tarot: 2200,
  dice: 1600,
  siam_si: 1200,
};

interface OracleTableProps {
  kind: OracleKind;
  dreamBook: readonly DreamSymbol[];
  /** Nobody born after this day may play. */
  latestBirthday: string;
}

/** Where a visitor asks an oracle and receives a number. */
export function OracleTable({ kind, dreamBook, latestBirthday }: OracleTableProps) {
  const t = useTranslations();
  const locale = useLocale();
  const [reading, setReading] = useState<Reading | null>(null);
  const [status, setStatus] = useState<"idle" | "asking" | "failed">("idle");
  const [dreams, setDreams] = useState<readonly string[]>([]);
  const [copied, setCopied] = useState(false);
  const result = useRef<HTMLElement>(null);

  // On a phone the number lies below the fold, so it comes into view once the signs have settled.
  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(
      () => result.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
      REVEAL_MS[reading.kind] ?? 0,
    );
    return () => clearTimeout(timer);
  }, [reading]);

  const draw = async (body: ReturnType<typeof question>, suspense = 0) => {
    setStatus("asking");
    setReading(null);
    setCopied(false);
    try {
      const [answer] = await Promise.all([
        call<Reading>("/oracles", { body }),
        new Promise((resolve) => setTimeout(resolve, suspense)),
      ]);
      setReading(answer);
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  };

  const { armed, motion, arm, disarm } = useShake(kind === "siam_si");
  const [cup, setCup] = useState({ round: 0, shakesItself: false });

  const startCup = async () => {
    setStatus("asking");
    if (armed) {
      disarm();
      setCup({ ...cup, shakesItself: true });
      return;
    }
    setReading(null);
    const ready = await arm();
    setCup({ round: cup.round + 1, shakesItself: !ready });
    if (ready) setStatus("idle");
  };
  const takeStick = () => {
    disarm();
    navigator.vibrate?.(80);
    void draw({ kind: "siam_si" }, FALL_MS);
  };

  const ask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (kind === "siam_si") return startCup();
    return draw(question(kind, new FormData(event.currentTarget), dreams));
  };

  const copy = async (number: string) => {
    await navigator.clipboard.writeText(number);
    setCopied(true);
  };

  const hasOwnButton = kind === "tarot" || kind === "dice" || kind === "siam_si";
  const button = hasOwnButton ? t(`play.${kind}.ask`) : t("play.ask");
  return (
    <div className="ticket grid overflow-hidden max-lg:-mx-4 max-lg:rounded-none lg:grid-cols-[1fr_21rem] lg:grid-rows-[auto_1fr]">
      <form onSubmit={ask} className="space-y-5 p-4 lg:space-y-6 lg:p-8">
        {kind === "lucky_number" && (
          <label className="block">
            <span className="font-semibold">{t("play.lucky_number.label")}</span>
            <input
              name="number"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{1,6}"
              maxLength={6}
              required
              autoComplete="off"
              className="mt-2 block field w-full max-w-72 py-3 numerals text-5xl"
            />
          </label>
        )}
        {kind === "birthday" && (
          <label className="block">
            <span className="font-semibold">{t("play.birthday.label")}</span>
            <input
              name="born_on"
              type="date"
              min="1900-01-01"
              max={latestBirthday}
              required
              autoComplete="bday"
              className="mt-2 block field text-xl"
            />
          </label>
        )}
        {kind === "dream" && (
          <fieldset>
            <legend className="font-semibold">{t("play.dream.label")}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {dreamBook.map(({ symbol }) => {
                const chosen = dreams.includes(symbol);
                return (
                  <button
                    key={symbol}
                    type="button"
                    aria-pressed={chosen}
                    disabled={!chosen && dreams.length === MAX_DREAMS}
                    onClick={() =>
                      setDreams(chosen ? dreams.filter((it) => it !== symbol) : [...dreams, symbol])
                    }
                    className="button-quiet px-4 aria-pressed:border-day aria-pressed:bg-day aria-pressed:text-on-day"
                  >
                    {t(`dreams.${symbol as keyof (typeof messages)["dreams"]}`)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        {kind === "tarot" && (
          <TarotCards key={reading?.number ?? "closed"} steps={reading?.steps} />
        )}
        {kind === "dice" && reading && <ReadingSteps reading={reading} />}
        {kind === "siam_si" && (
          <SiamSiScene
            key={cup.round}
            shakenBy={cup.shakesItself ? "itself" : armed ? "phone" : "nobody"}
            motion={motion}
            number={reading?.steps[0]?.detail}
            onFall={takeStick}
          />
        )}
        <p role="status" className="font-display text-2xl empty:hidden">
          {armed && t("play.siam_si.shake")}
        </p>

        <p className="max-w-[60ch] text-soft">{t(`play.${kind}.help`)}</p>
        <button
          type="submit"
          className={`${armed ? "button-quiet" : "button-primary"} max-lg:w-full`}
          disabled={status === "asking" || (kind === "dream" && dreams.length === 0)}
        >
          {armed ? t("play.siam_si.without") : reading && hasOwnButton ? t("play.again") : button}
        </button>
        {status === "failed" && <p role="alert">{t("play.failed")}</p>}
      </form>

      <aside
        ref={result}
        aria-live="polite"
        className="ticket-stub flex scroll-mb-20 flex-col gap-4 p-4 pt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:gap-5 lg:p-8"
      >
        <p className="text-soft">
          {t("play.result", {
            date: reading ? formatDay(reading.target_date, locale) : "…",
          })}
        </p>
        {reading ? (
          <>
            <Digits value={reading.number} className="text-6xl lg:text-5xl" />
            <button type="button" className="button-quiet" onClick={() => copy(reading.number)}>
              {copied ? t("play.copied") : t("play.copy")}
            </button>
          </>
        ) : (
          <p aria-hidden className="numerals text-6xl text-engraving lg:text-5xl">
            ??????
          </p>
        )}
        <Disclaimer className="mt-auto text-sm text-soft" />
      </aside>

      {reading && kind !== "dice" && (
        <section className="border-t border-dashed border-engraving p-4 lg:mx-8 lg:px-0 lg:py-6">
          <h2 className="mb-3 text-xl">{t("play.steps")}</h2>
          <ReadingSteps reading={reading} />
        </section>
      )}
    </div>
  );
}

function question(kind: OracleKind, form: FormData, symbols: readonly string[]) {
  switch (kind) {
    case "lucky_number":
      return { kind, number: Number(form.get("number")) };
    case "birthday":
      return { kind, born_on: form.get("born_on") };
    case "dream":
      return { kind, symbols };
    default:
      return { kind };
  }
}
