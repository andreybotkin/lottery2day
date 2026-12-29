import { useState } from "react";
import { useConfirmed } from "@/features/age/store";
import type { ShakenBy } from "./useSimulation";
import { useShake } from "./useShake";

/** A game that starts when the phone is shaken or, after a tap, shakes itself. */
export function useShakenGame(onStart: () => void) {
  // The age gate covers the page, but a phone could be shaken behind it.
  const isAdult = useConfirmed() === true;
  const { armed, motion, arm, disarm } = useShake(isAdult);
  const [{ round, shakesItself }, setGame] = useState({ round: 0, shakesItself: false });
  const [busy, setBusy] = useState(false);

  /** Call it from a tap. While the phone waits to be shaken, the tap replaces the shaking. */
  const start = async () => {
    setBusy(true);
    if (armed) {
      disarm();
      setGame({ round, shakesItself: true });
      return;
    }
    onStart();
    const ready = await arm();
    setGame({ round: round + 1, shakesItself: !ready });
    if (ready) setBusy(false);
  };
  /** The dice are cast: more shaking changes nothing. */
  const close = () => {
    disarm();
    setBusy(true);
  };
  const finish = () => {
    disarm();
    setBusy(false);
  };

  const shakenBy: ShakenBy = shakesItself ? "itself" : armed ? "phone" : "nobody";
  return { round, armed, busy, motion, shakenBy, start, close, finish };
}
