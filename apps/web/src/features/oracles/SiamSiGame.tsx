import { useTranslations } from "next-intl";
import { useState } from "react";
import type messages from "../../../messages/en.json";
import { readStick } from "./domain/chance";
import type { GameProps } from "./game";
import { ShakeControls } from "./ShakeControls";
import { SiamSiScene } from "./SiamSiScene";
import { useShakenGame } from "./useShakenGame";

type Omen = keyof (typeof messages)["omens"];

export function SiamSiGame({ forecast, meanings, onReading }: GameProps) {
  const t = useTranslations("omens");
  const [stick, setStick] = useState<number | null>(null);
  const game = useShakenGame(() => {
    setStick(null);
    onReading(null);
  });
  const fortune = meanings.sticks?.[String(stick) as keyof typeof meanings.sticks];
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
      {fortune && (
        <section className="reading">
          <p className="font-semibold text-day">{t(fortune.omen as Omen)}</p>
          <h2 className="mt-1 text-2xl">{fortune.title}</h2>
          <p className="mt-2 max-w-[60ch]">{fortune.text}</p>
        </section>
      )}
      <ShakeControls kind="siam_si" game={game} isOver={stick !== null} />
    </>
  );
}
