"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { decide, useConsent } from "./store";

export function ConsentBanner() {
  const t = useTranslations("cookies");
  if (useConsent() !== "undecided") return null;
  return (
    <section
      aria-label={t("title")}
      className="fixed inset-x-3 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-2xl rounded-xl border border-day bg-paper p-3 md:flex md:items-center md:gap-4 lg:bottom-3"
    >
      <p className="text-[0.8125rem]/snug">
        {t("question")}{" "}
        <Link href="/cookies" className="font-semibold underline underline-offset-2">
          {t("details")}
        </Link>
      </p>
      <div className="mt-2 flex shrink-0 gap-2 md:mt-0">
        <button
          type="button"
          className="button-quiet flex-1 text-sm"
          onClick={() => decide("denied")}
        >
          {t("decline")}
        </button>
        <button
          type="button"
          className="button-quiet flex-1 text-sm"
          onClick={() => decide("granted")}
        >
          {t("accept")}
        </button>
      </div>
    </section>
  );
}
