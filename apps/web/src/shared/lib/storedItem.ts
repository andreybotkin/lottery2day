import { useSyncExternalStore } from "react";

/** Reads what is stored under a key. It must return a primitive, so that React can compare it. */
type Parse<T> = (stored: string | null, now: number) => T;

/**
 * One entry in local storage that components can follow, in all tabs. A browser may block storage.
 * Then the entry starts as `whenBlocked` and lives as long as the page.
 */
export function storedItem(key: string, whenBlocked: string | null = null) {
  const listeners = new Set<() => void>();
  let memory = whenBlocked;

  const load = () => {
    try {
      return localStorage.getItem(key);
    } catch {
      return memory;
    }
  };
  const read = <T>(parse: Parse<T>): T => parse(load(), Date.now());

  const write = (value: string) => {
    memory = value;
    try {
      localStorage.setItem(key, value);
    } catch {
      // Blocked: `memory` has to do.
    }
    listeners.forEach((notify) => notify());
  };

  const subscribe = (notify: () => void) => {
    listeners.add(notify);
    window.addEventListener("storage", notify);
    return () => {
      listeners.delete(notify);
      window.removeEventListener("storage", notify);
    };
  };
  /** `null` while rendering on the server. */
  const useItem = <T>(parse: Parse<T>): T | null =>
    useSyncExternalStore(
      subscribe,
      () => read(parse),
      () => null,
    );

  return { read, write, use: useItem };
}
