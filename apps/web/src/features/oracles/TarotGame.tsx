import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { CardBackPattern, CardHeap, type Departure } from "./CardHeap";
import { CardReading } from "./CardReading";
import { readCards, shuffleDeck, SPREAD } from "./domain/chance";
import { chance } from "./domain/random";
import type { GameProps } from "./game";
import type { Point } from "./heap";
import { TarotCards } from "./TarotCards";

type Place = { card: number; from: Departure } | null;

const newGame = (round: number) => ({
  round,
  /** What is on the front of each card in the heap. It is settled before anybody touches them. */
  deck: shuffleDeck(chance),
  /** The past, the present and the future. */
  places: Array<Place>(SPREAD).fill(null) as readonly Place[],
  /** How many cards lie face up. */
  open: 0,
});

export function TarotGame({ meanings, onReading }: GameProps) {
  const t = useTranslations("play");
  const [{ round, deck, places, open }, setGame] = useState(() => newGame(0));
  const [isHeld, setIsHeld] = useState(false);
  const spread = useRef<HTMLUListElement>(null);
  const cards = places.map((place) => place && { step: deck[place.card]!, from: place.from });
  const steps = cards.flatMap((card) => (card ? [card.step] : []));
  const isRead = open === SPREAD;

  /** The place nearest to a point on the screen. */
  const placeAt = ({ x }: Point) => {
    const distances = [...spread.current!.children].map((place) => {
      const box = place.getBoundingClientRect();
      return Math.abs(box.left + box.width / 2 - x);
    });
    return distances.indexOf(Math.min(...distances));
  };
  const take = (card: number, from: Departure, to?: Point) => {
    const wanted = to ? placeAt(to) : -1;
    setGame((game) => {
      const free = game.places[wanted] === null ? wanted : game.places.indexOf(null);
      if (free < 0 || game.places.some((place) => place?.card === card)) return game;
      return {
        ...game,
        places: game.places.map((place, index) => (index === free ? { card, from } : place)),
      };
    });
  };
  const turnOver = () => {
    setGame((game) => ({ ...game, open: game.open + 1 }));
    if (open + 1 === SPREAD) onReading(readCards(steps));
  };
  const startOver = () => {
    setGame(newGame(round + 1));
    onReading(null);
  };

  return (
    <>
      <CardBackPattern />
      <div>
        <div className={isRead ? "" : "flex items-center gap-4 lg:gap-6"}>
          <TarotCards
            key={round}
            ref={spread}
            cards={cards}
            isRead={isRead}
            isWaiting={isHeld}
            onOpen={turnOver}
          />
          {!isRead && (
            // The words keep their room while the last card turns over.
            <div className={steps.length === SPREAD ? "invisible" : ""}>
              <p role="status" className="font-display text-lg leading-tight lg:text-2xl">
                {t("tarot.pick", { count: SPREAD - steps.length })}
              </p>
              <p className="mt-1 text-sm leading-snug text-soft lg:text-base">{t("tarot.push")}</p>
            </div>
          )}
        </div>
        {!isRead && (
          <CardHeap
            key={round}
            count={deck.length}
            taken={places.flatMap((place) => (place ? [place.card] : []))}
            onTake={take}
            onHold={setIsHeld}
          />
        )}
      </div>
      {isRead && (
        <>
          <CardReading cards={steps} meanings={meanings} />
          <button type="button" className="button-primary max-lg:w-full" onClick={startOver}>
            {t("again")}
          </button>
        </>
      )}
    </>
  );
}
