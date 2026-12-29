import { useEffect, useRef, useState } from "react";
import { createShakeMeter, REST } from "./shake";
import type { Vector } from "./vector";

const SENSOR_TIMEOUT_MS = 500;

/** Safari on iOS asks the visitor first, and only in response to a tap. */
type GuardedMotionEvent = { requestPermission?: () => Promise<PermissionState> };

const guard = () => (window.DeviceMotionEvent as GuardedMotionEvent | undefined)?.requestPermission;

/** Some laptops have the sensor too, but nobody should have to shake a laptop. */
const isHandheld = () =>
  "DeviceMotionEvent" in window && window.matchMedia("(pointer: coarse)").matches;

function readingOf({ accelerationIncludingGravity: it }: DeviceMotionEvent): Vector | null {
  return it && it.x !== null && it.y !== null && it.z !== null ? [it.x, it.y, it.z] : null;
}

/** Browsers announce the sensor even where there is none, so only a real reading proves it. */
function hasSensor(): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (found: boolean) => {
      clearTimeout(timer);
      window.removeEventListener("devicemotion", listen);
      resolve(found);
    };
    const listen = (event: DeviceMotionEvent) => {
      if (readingOf(event)) finish(true);
    };
    const timer = setTimeout(() => finish(false), SENSOR_TIMEOUT_MS);
    window.addEventListener("devicemotion", listen);
  });
}

async function isAllowed(): Promise<boolean> {
  if (!guard()) return true;
  try {
    return (await (DeviceMotionEvent as GuardedMotionEvent).requestPermission?.()) === "granted";
  } catch {
    return false;
  }
}

/** Follows the motion of the phone while armed. Where that is impossible, it never gets armed. */
export function useShake(enabled: boolean) {
  const [armed, setArmed] = useState(false);
  // Readings come sixty times a second, too often for a state.
  const motion = useRef(REST);

  useEffect(() => {
    if (!enabled || !isHandheld() || guard()) return;
    let left = false;
    void hasSensor().then((found) => {
      if (found && !left) setArmed(true);
    });
    return () => {
      left = true;
    };
  }, [enabled]);

  useEffect(() => {
    if (!armed) return;
    const measure = createShakeMeter();
    const listen = (event: DeviceMotionEvent) => {
      const reading = readingOf(event);
      if (reading) motion.current = measure(reading, event.timeStamp);
    };
    window.addEventListener("devicemotion", listen);
    return () => {
      window.removeEventListener("devicemotion", listen);
      motion.current = REST;
    };
  }, [armed]);

  /** Call it from a tap. Tells whether the phone can be shaken now. */
  const arm = async () => {
    const ready = isHandheld() && (await isAllowed()) && (await hasSensor());
    setArmed(ready);
    return ready;
  };
  const disarm = () => setArmed(false);

  return { armed, motion, arm, disarm };
}
