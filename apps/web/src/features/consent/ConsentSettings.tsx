"use client";

import { useTranslations } from "next-intl";
import { decide, useConsent } from "./store";

/** Lets the visitor change the choice at any time, as easily as it was made. */
export function ConsentSettings() {
  const t = useTranslations("cookies");
  const consent = useConsent();
  return (
    <div className="ticket p-6">
      <p aria-live="polite" className="font-semibold">
        {t(`status.${consent ?? "undecided"}`)}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="button-quiet"
          disabled={consent === "denied"}
          onClick={() => decide("denied")}
        >
          {t("decline")}
        </button>
        <button
          type="button"
          className="button-quiet"
          disabled={consent === "granted"}
          onClick={() => decide("granted")}
        >
          {t("accept")}
        </button>
      </div>
    </div>
  );
}
