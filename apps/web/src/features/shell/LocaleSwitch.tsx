"use client";

import { useLocale, useTranslations } from "next-intl";
import { CHOSEN_LOCALE } from "@/features/locale/choose";
import { Link, usePathname } from "@/shared/i18n/navigation";
import { routing, type Locale } from "@/shared/i18n/routing";
import { storedItem } from "@/shared/lib/storedItem";

const chosen = storedItem(CHOSEN_LOCALE);
const NAMES: Record<Locale, string> = { en: "English", th: "ไทย" };

export function LocaleSwitch() {
  const t = useTranslations("nav");
  const current = useLocale();
  const pathname = usePathname();
  return (
    <ul aria-label={t("language")} className="flex">
      {routing.locales.map((locale) => (
        <li key={locale}>
          <Link
            href={pathname}
            locale={locale}
            onClick={() => chosen.write(locale)}
            lang={locale}
            aria-label={NAMES[locale]}
            aria-current={locale === current ? "true" : undefined}
            className="flex min-h-11 items-center px-2 text-sm text-soft hover:text-ink aria-[current=true]:font-semibold aria-[current=true]:text-ink aria-[current=true]:underline aria-[current=true]:underline-offset-4"
          >
            {NAMES[locale]}
          </Link>
        </li>
      ))}
    </ul>
  );
}
