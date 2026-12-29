import { useTranslations } from "next-intl";
import { useState } from "react";
import { readStick } from "./domain/chance";
import type { GameProps } from "./game";
import { ShakeControls } from "./ShakeControls";
import { SiamSiScene } from "./SiamSiScene";
import { useShakenGame } from "./useShakenGame";

const FORTUNES = ["0", "1", "2", "3"] as const;

export function SiamSiGame({ forecast, onReading }: GameProps) {
  const t = useTranslations("fortunes");
  const [stick, setStick] = useState<number | null>(null);
  const game = useShakenGame(() => {
    setStick(null);
    onReading(null);
  });
  return (
    <>
      <SiamSiScene
        key={game.round}
        shakenBy={game.shakenBy}
        motion={game.motion}
        onFall={() => {
          game.close();
          navigator.vibrate?.(80);
        }}
        onLand={(number) => {
          game.finish();
          setStick(number);
          onReading(readStick(number, forecast));
        }}
      />
      {stick !== null && (
        <p className="max-w-[50ch] font-display text-2xl">
          {t(FORTUNES[stick % FORTUNES.length]!)}
        </p>
      )}
      <ShakeControls kind="siam_si" game={game} isOver={stick !== null} />
    </>
  );
}
