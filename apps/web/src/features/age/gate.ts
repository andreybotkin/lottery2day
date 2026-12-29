/** The id of the dialog, which a script opens before React runs. */
export const GATE_ID = "age-gate";
export const AGE_KEY = "lottery2day.age";
export const VALID_FOR_MS = 365 * 24 * 60 * 60 * 1000;

/** These pages explain the site and its rules, so everybody may read them. */
export const OPEN_PAGES = ["/terms", "/privacy", "/cookies", "/responsible-play"];

/** Whether the visitor has confirmed being an adult. Only the moment of the answer is stored. */
export const isConfirmed = (stored: string | null, now: number) =>
  stored !== null && now - Number(stored) < VALID_FOR_MS;
