"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { decide, useConsent } from "./store";

export function ConsentBanner() {
  const t = useTranslations("cookies");
  const privacy = useTranslations("privacy");
  if (useConsent() !== "undecided") return null;
  return (
    <section
      aria-label={t("title")}
      className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-3xl rounded-2xl border-[1.5px] border-day bg-paper p-4 md:flex md:items-center md:gap-6 md:p-5 lg:bottom-3"
    >
      <p className="text-sm">
        {t("question")}{" "}
        <Link href="/cookies" className="font-semibold underline underline-offset-4">
          {t("title")}
        </Link>
        {", "}
        <Link href="/privacy" className="font-semibold underline underline-offset-4">
          {privacy("title")}
        </Link>
      </p>
      <div className="mt-3 flex shrink-0 gap-2 md:mt-0">
        <button
          type="button"
          className="button-quiet flex-1 whitespace-nowrap"
          onClick={() => decide("denied")}
        >
          {t("decline")}
        </button>
        <button
          type="button"
          className="button-quiet flex-1 whitespace-nowrap"
          onClick={() => decide("granted")}
        >
          {t("accept")}
        </button>
      </div>
    </section>
  );
}
