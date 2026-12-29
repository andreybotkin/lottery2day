import { useTranslations } from "next-intl";
import { useState } from "react";
import { CardReading } from "./CardReading";
import { CardBackPattern, CardHeap, type Departure } from "./CardHeap";
import { readCards, shuffleDeck, SPREAD } from "./domain/chance";
import { chance } from "./domain/random";
import type { GameProps } from "./game";
import { TarotCards } from "./TarotCards";

const newGame = (round: number) => ({
  round,
  /** What is on the front of each card in the heap. It is settled before anybody touches them. */
  deck: shuffleDeck(chance),
  taken: [] as readonly { card: number; from: Departure }[],
});

export function TarotGame({ meanings, onReading }: GameProps) {
  const t = useTranslations("play");
  const [{ round, deck, taken }, setGame] = useState(() => newGame(0));
  const isOver = taken.length === SPREAD;

  const take = (card: number, from: Departure) => {
    if (isOver || taken.some((it) => it.card === card)) return;
    const all = [...taken, { card, from }];
    setGame({ round, deck, taken: all });
    if (all.length === SPREAD) onReading(readCards(all.map((it) => deck[it.card]!)));
  };
  const startOver = () => {
    setGame(newGame(round + 1));
    onReading(null);
  };

  return (
    <>
      <CardBackPattern />
      <TarotCards
        key={`spread-${round}`}
        cards={taken.map(({ card, from }) => ({ step: deck[card]!, from }))}
      />
      {isOver ? (
        <>
          <CardReading cards={taken.map(({ card }) => deck[card]!)} meanings={meanings} />
          <button type="button" className="button-primary max-lg:w-full" onClick={startOver}>
            {t("again")}
          </button>
        </>
      ) : (
        <div>
          <p role="status" className="font-display text-2xl">
            {t("tarot.pick", { count: SPREAD - taken.length })}
          </p>
          <p className="mt-1 text-soft">{t("tarot.push")}</p>
          <CardHeap
            key={`heap-${round}`}
            count={deck.length}
            taken={taken.map(({ card }) => card)}
            onTake={take}
          />
        </div>
      )}
    </>
  );
}
