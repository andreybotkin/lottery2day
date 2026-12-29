import { useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type messages from "../../../messages/en.json";
import { CardBack, type Departure } from "./CardHeap";
import { SPREAD_PLACES } from "./CardReading";
import type { Step } from "./domain/reading";

export type CardSlug = keyof (typeof messages)["tarot"];

const FLIGHT_MS = 520;

interface TakenCard {
  step: Step;
  from: Departure;
}

/** Room for three cards. Each flies in from the heap and turns over. */
export function TarotCards({ cards }: { cards: readonly TakenCard[] }) {
  const t = useTranslations("spread");
  return (
    <ul className="relative z-10 mx-auto grid max-w-[17rem] grid-cols-3 gap-3 sm:max-w-md sm:gap-6">
      {SPREAD_PLACES.map((place, index) => {
        const card = cards[index];
        return (
          <li key={place} className="text-center">
            <div className="card-place">{card ? <FlyingCard {...card} /> : t(place)}</div>
            {/* The heap below must not move while somebody reaches for it. */}
            <div className="mt-2 min-h-24">{card && <Caption step={card.step} />}</div>
          </li>
        );
      })}
    </ul>
  );
}

function FlyingCard({ step, from }: TakenCard) {
  const card = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);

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
    flight.onfinish = () => setIsOpen(true);
    return () => flight.cancel();
  }, [from]);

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
    <p className="card-caption text-sm">
      <span className="block numerals text-3xl text-day">{step.digits}</span>
      <span className="block font-semibold">{t(`tarot.${step.symbol as CardSlug}`)}</span>
      {step.detail === "reversed" && <span className="text-soft">{t("steps.reversed")}</span>}
    </p>
  );
}
