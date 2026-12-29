import { useSyncExternalStore } from "react";

/** The visitor's choice about analytics. Nothing optional loads before it is "granted". */
export type Consent = "granted" | "denied" | "undecided";

const KEY = "lottery2day.consent";
/** Raise it whenever the question changes: a consent covers only what the visitor was told. */
const QUESTION = "2";
const VALID_FOR_MS = 365 * 24 * 60 * 60 * 1000;
const listeners = new Set<() => void>();

export function parseConsent(stored: string | null, now: number): Consent {
  if (!stored) return "undecided";
  const [choice, decidedAt, question] = stored.split("@");
  if (choice !== "granted" && choice !== "denied") return "undecided";
  if (choice === "granted" && question !== QUESTION) return "undecided";
  return now - Number(decidedAt) < VALID_FOR_MS ? choice : "undecided";
}

export const serializeConsent = (choice: "granted" | "denied", now: number) =>
  `${choice}@${now}@${QUESTION}`;

/** Names among `cookies` (a `document.cookie` string) that Google Analytics has set. */
export const analyticsCookies = (cookies: string): string[] =>
  cookies
    .split(";")
    .map((cookie) => cookie.split("=")[0]?.trim() ?? "")
    .filter((name) => /^_ga($|_)|^_gid$|^_gat/.test(name));

function read(): Consent {
  try {
    return parseConsent(localStorage.getItem(KEY), Date.now());
  } catch {
    return "denied"; // Storage is blocked, so a choice could not be remembered.
  }
}

/** Deletes the cookies of Google Analytics. */
export function forgetAnalytics() {
  const labels = location.hostname.split(".");
  const domains = labels.map((_, index) => labels.slice(index).join("."));
  for (const name of analyticsCookies(document.cookie)) {
    document.cookie = `${name}=; Max-Age=0; path=/`;
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`;
  }
}

export function decide(choice: "granted" | "denied") {
  const withdrawn = read() === "granted" && choice === "denied";
  localStorage.setItem(KEY, serializeConsent(choice, Date.now()));
  if (withdrawn) {
    location.reload(); // A script that already runs can only be removed with the page.
    return;
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

/** `null` while rendering on the server, where the choice is unknown. */
export const useConsent = (): Consent | null => useSyncExternalStore(subscribe, read, () => null);
