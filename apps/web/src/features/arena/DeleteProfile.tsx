"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { deletePlayer } from "./session";

/** Deletes the profile on the server after a second click. */
export function DeleteProfile({ onDeleted }: { onDeleted: () => void }) {
  const t = useTranslations("arena.delete");
  const [state, setState] = useState<"closed" | "asking" | "busy" | "failed">("closed");

  const remove = async () => {
    setState("busy");
    try {
      await deletePlayer();
      onDeleted();
    } catch {
      setState("failed");
    }
  };

  if (state === "closed") {
    return (
      <button
        type="button"
        className="mt-2 inline-flex min-h-11 items-center text-sm text-soft underline underline-offset-4 hover:text-ink"
        onClick={() => setState("asking")}
      >
        {t("open")}
      </button>
    );
  }
  return (
    <div role="group" aria-label={t("open")} className="mt-4">
      <p aria-live="polite" className="text-sm">
        {state === "failed" ? t("failed") : t("question")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="button-quiet" disabled={state === "busy"} onClick={remove}>
          {t("confirm")}
        </button>
        <button
          type="button"
          className="button-quiet"
          autoFocus
          disabled={state === "busy"}
          onClick={() => setState("closed")}
        >
          {t("keep")}
        </button>
      </div>
    </div>
  );
}
