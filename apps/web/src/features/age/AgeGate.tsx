"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { LocaleSwitch } from "@/features/shell/LocaleSwitch";
import { usePathname } from "@/shared/i18n/navigation";
import { policyLinks } from "@/shared/ui/Policy";
import { GATE_ID, OPEN_PAGES } from "./gate";
import { confirmAge, useConfirmed } from "./store";

/**
 * Asks on entry whether the visitor is 20 or older. `OpenAgeGate` shows it before the first paint.
 * The page behind stays in the document for search engines and for browsers without scripts.
 */
export function AgeGate() {
  const t = useTranslations("age");
  const confirmed = useConfirmed();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [isYounger, setIsYounger] = useState(false);
  const needed = confirmed === false && !OPEN_PAGES.includes(pathname);

  const show = () => {
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    dialog.current?.focus(); // The question comes first, not one of its answers.
  };
  useEffect(() => {
    if (needed) show();
    else if (confirmed !== null) dialog.current?.close();
  }, [needed, confirmed]);

  return (
    <dialog
      ref={dialog}
      id={GATE_ID}
      aria-labelledby="age-title"
      aria-describedby="age-text"
      tabIndex={-1}
      closedby="none"
      onCancel={(event) => event.preventDefault()}
      onClose={() => needed && show()}
      // `OpenAgeGate` may have opened it already.
      suppressHydrationWarning
      className="ticket m-auto w-[min(100%-2rem,27rem)] p-6 text-ink outline-none backdrop:bg-desk sm:p-8"
    >
      <div aria-live="polite">
        <h2 id="age-title" className="text-2xl/normal">
          {t(isYounger ? "youngerTitle" : "title")}
        </h2>
        <p id="age-text" className="mt-3">
          {t.rich(isYounger ? "younger" : "body", policyLinks)}
        </p>
      </div>
      <div className="mt-6 grid gap-2">
        {isYounger ? (
          <button type="button" className="button-quiet" onClick={() => setIsYounger(false)}>
            {t("back")}
          </button>
        ) : (
          <>
            <button type="button" className="button-primary" onClick={confirmAge}>
              {t("yes")}
            </button>
            <button type="button" className="button-quiet" onClick={() => setIsYounger(true)}>
              {t("no")}
            </button>
          </>
        )}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 border-t border-dashed border-engraving pt-3 text-sm">
        <span>{t.rich("links", policyLinks)}</span>
        <div className="-mx-2">
          <LocaleSwitch />
        </div>
      </div>
    </dialog>
  );
}
