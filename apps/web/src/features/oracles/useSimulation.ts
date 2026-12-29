import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { REST, type Motion } from "./shake";

/** Who shakes: the visitor with the phone, or the game after a tap. */
export type ShakenBy = "nobody" | "phone" | "itself";

/** Shakes away from the body, as in a temple, for everyone who does not shake a phone. */
function createHand(): (seconds: number) => Motion {
  const force = 20 + 8 * Math.random();
  const pace = 2 * Math.PI * (3 + Math.random());
  const sway = 6 * (Math.random() - 0.5);
  return (seconds) => {
    const ahead = force * Math.sin(pace * seconds);
    const strength = Math.abs(ahead);
    return { side: sway, ahead, up: strength / 2, strength, shaking: true };
  };
}

interface Simulation {
  shakenBy: ShakenBy;
  motion: RefObject<Motion>;
  /** For how long, in seconds, the game shakes itself. */
  patience?: number;
  /**
   * Prepares a run and gives back its step, which tells whether there is more to come. A calm run
   * should show only how it ends, because the visitor wants less motion.
   */
  begin: (calm: boolean) => (motion: Motion, seconds: number) => boolean;
}

/** Runs a simulation frame by frame, from the first shake until nothing moves any more. */
export function useSimulation({ shakenBy, motion, patience = Infinity, begin }: Simulation) {
  // Once it moves it goes on to its end, also after the shaking is over.
  const [started, setStarted] = useState(false);
  if (shakenBy !== "nobody" && !started) setStarted(true);

  const motionAt = useEffectEvent((seconds: number, hand: ReturnType<typeof createHand>) => {
    if (shakenBy !== "itself") return motion.current;
    return seconds < patience ? hand(seconds) : REST;
  });
  const prepare = useEffectEvent(begin);

  useEffect(() => {
    if (!started) return;
    const step = prepare(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const hand = createHand();
    let before: number | null = null;
    let elapsed = 0;
    let frame = requestAnimationFrame(function next(now) {
      const seconds = before === null ? 0 : (now - before) / 1000;
      before = now;
      elapsed += seconds;
      if (step(motionAt(elapsed, hand), seconds)) frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [started]);
}
