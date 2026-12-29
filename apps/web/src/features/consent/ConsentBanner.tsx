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
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border-[1.5px] border-day bg-paper p-5 md:flex md:items-center md:gap-6"
    >
      <p className="text-sm">
        {t("question")}{" "}
        <Link href="/cookies" className="font-semibold underline underline-offset-4">
          {t("title")}
        </Link>
      </p>
      <div className="mt-4 flex shrink-0 gap-2 md:mt-0">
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
