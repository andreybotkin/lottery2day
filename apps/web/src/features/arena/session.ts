import { useSyncExternalStore } from "react";
import { ApiError, call } from "@/shared/api/client";
import type { NewPlayer } from "@/shared/api/types";

const KEY = "lottery2day.player";
const listeners = new Set<() => void>();

/** The key of the player who lives on this device. */
export const storedToken = () => localStorage.getItem(KEY);

function store(token: string | null) {
  if (token) localStorage.setItem(KEY, token);
  else localStorage.removeItem(KEY);
  listeners.forEach((notify) => notify());
}

export const forgetPlayer = () => store(null);

/** Call it only after the visitor confirmed the age and accepted the terms. */
export async function tokenOrNewPlayer(): Promise<string> {
  const stored = storedToken();
  if (stored) return stored;
  const confirmed = { is_adult: true, accepts_terms: true };
  const { token } = await call<NewPlayer>("/arena/players", { body: confirmed });
  store(token);
  return token;
}

/** Deletes the player on the server first, so that a failure leaves the key for another try. */
export async function deletePlayer() {
  const token = storedToken();
  try {
    if (token) await call("/arena/me", { method: "DELETE", token });
  } catch (error) {
    const alreadyGone = error instanceof ApiError && error.status === 401;
    if (!alreadyGone) throw error;
  }
  forgetPlayer();
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

/** `null` while rendering on the server, where the device is unknown. */
export const useHasPlayer = (): boolean | null =>
  useSyncExternalStore(
    subscribe,
    () => storedToken() !== null,
    () => null,
  );
