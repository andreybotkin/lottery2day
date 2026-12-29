import { call } from "@/shared/api/client";
import type { NewPlayer } from "@/shared/api/types";

const KEY = "lottery2day.player";

/** The key of the anonymous player who lives on this device. */
export const storedToken = () => localStorage.getItem(KEY);

export const forgetPlayer = () => localStorage.removeItem(KEY);

export async function tokenOrNewPlayer(): Promise<string> {
  const stored = storedToken();
  if (stored) return stored;
  const { token } = await call<NewPlayer>("/arena/players", { body: {} });
  localStorage.setItem(KEY, token);
  return token;
}
