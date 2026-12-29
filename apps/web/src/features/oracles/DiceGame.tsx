import { useState } from "react";
import { DiceTray } from "./DiceTray";
import { readDice } from "./domain/chance";
import type { GameProps } from "./game";
import { ShakeControls } from "./ShakeControls";
import { useShakenGame } from "./useShakenGame";

export function DiceGame({ onReading }: GameProps) {
  const [isOver, setIsOver] = useState(false);
  const game = useShakenGame(() => {
    setIsOver(false);
    onReading(null);
  });
  return (
    <>
      <DiceTray
        key={game.round}
        shakenBy={game.shakenBy}
        motion={game.motion}
        onRest={(pairs) => {
          game.finish();
          setIsOver(true);
          onReading(readDice(pairs));
        }}
      />
      <ShakeControls kind="dice" game={game} isOver={isOver} />
    </>
  );
}
