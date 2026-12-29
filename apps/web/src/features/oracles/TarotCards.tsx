import { useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useEffectEvent, useRef, useState, type Ref } from "react";
import type messages from "../../../messages/en.json";
import { CardBack, type Departure } from "./CardHeap";
import { SPREAD_PLACES } from "./CardReading";
import type { Step } from "./domain/reading";

export type CardSlug = keyof (typeof messages)["tarot"];

const FLIGHT_MS = 380;
/** A little longer than a card takes to turn over. */
const TURN_MS = 750;

interface TakenCard {
  step: Step;
  from: Departure;
}

interface TarotCardsProps {
  ref: Ref<HTMLUListElement>;
  /** From the past to the future. */
  cards: readonly (TakenCard | null)[];
  /** All cards lie open. Until then they leave most of a small screen to the heap. */
  isRead: boolean;
  /** Somebody holds a card that could be put here. */
  isWaiting: boolean;
  /** A card has turned over. */
  onOpen: () => void;
}

/** Places for three cards. Each flies in from the heap and turns over. */
export function TarotCards({ ref, cards, isRead, isWaiting, onOpen }: TarotCardsProps) {
  const t = useTranslations("spread");
  return (
    <ul
      ref={ref}
      className={`relative z-10 grid grid-cols-3 ${
        isRead ? "mx-auto max-w-[17rem] gap-3 sm:max-w-md sm:gap-6" : "w-44 shrink-0 gap-2 lg:w-72"
      }`}
    >
      {SPREAD_PLACES.map((place, index) => {
        const card = cards[index];
        return (
          <li key={place} className="text-center">
            <div className="card-place" data-waiting={isWaiting && !card}>
              {card ? <FlyingCard {...card} onOpen={onOpen} /> : t(place)}
            </div>
            {isRead && card && <Caption step={card.step} />}
          </li>
        );
      })}
    </ul>
  );
}

function FlyingCard({ step, from, onOpen }: TakenCard & { onOpen: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const opened = useEffectEvent(onOpen);

  useEffect(() => {
    const element = card.current!;
    const box = element.getBoundingClientRect();
    const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = [
      `translate(${from.x - box.x - box.width / 2}px, ${from.y - box.y - box.height / 2}px)`,
      `rotate(${from.angle}rad)`,
      `scale(${from.width / box.width})`,
    ].join(" ");
    const flight = element.animate([{ transform: start }, { transform: "none" }], {
      duration: isCalm ? 0 : FLIGHT_MS,
      easing: "cubic-bezier(0.3, 0, 0.2, 1)",
    });
    let timer: ReturnType<typeof setTimeout>;
    flight.onfinish = () => {
      setIsOpen(true);
      timer = setTimeout(() => opened(), isCalm ? 0 : TURN_MS);
    };
    return () => {
      clearTimeout(timer);
      flight.cancel();
    };
  }, [from.x, from.y, from.angle, from.width]);

  return (
    <div ref={card} className="card" data-open={isOpen}>
      <div className="card-inner">
        <div className="card-side card-back">
          <CardBack />
        </div>
        <div className="card-side card-front">
          <Image
            src={`/tarot/${step.symbol}.webp`}
            alt=""
            fill
            sizes="(min-width: 640px) 140px, 30vw"
            className={step.detail === "reversed" ? "rotate-180" : ""}
          />
        </div>
      </div>
    </div>
  );
}

function Caption({ step }: { step: Step }) {
  const t = useTranslations();
  return (
    <p className="card-caption mt-2 text-sm">
      <span className="block numerals text-3xl text-day">{step.digits}</span>
      <span className="block font-semibold">{t(`tarot.${step.symbol as CardSlug}`)}</span>
      {step.detail === "reversed" && <span className="text-soft">{t("steps.reversed")}</span>}
    </p>
  );
}
