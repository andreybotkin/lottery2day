import { useLocale, useTranslations } from "next-intl";
import type { Edition } from "@/shared/api/types";
import { formatDay } from "@/shared/lib/dates";

/** Since when a version exists and what it does today. */
export function EditionFacts({ edition }: { edition: Edition }) {
  const t = useTranslations("archive");
  const locale = useLocale();
  const day = edition.released_at.slice(0, 10);
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm text-soft">
      <time dateTime={day}>{t("since", { date: formatDay(day, locale) })}</time>
      <span className="font-semibold text-ink">{t("status", { status: edition.status })}</span>
    </p>
  );
}
