import { storedItem } from "@/shared/lib/storedItem";

/** The visitor's choice about analytics. Nothing optional loads before it is "granted". */
export type Consent = "granted" | "denied" | "undecided";

/** Raise it whenever the question changes: a consent covers only what the visitor was told. */
const QUESTION = "2";
const VALID_FOR_MS = 365 * 24 * 60 * 60 * 1000;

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

// Where storage is blocked a choice cannot be remembered, so nothing optional ever loads.
const item = storedItem("lottery2day.consent", serializeConsent("denied", Date.now()));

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
  const withdrawn = item.read(parseConsent) === "granted" && choice === "denied";
  item.write(serializeConsent(choice, Date.now()));
  // A script that already runs can only be removed with the page.
  if (withdrawn) location.reload();
}

/** `null` while rendering on the server, where the choice is unknown. */
export const useConsent = (): Consent | null => item.use(parseConsent);
