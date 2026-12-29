import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { formatDay } from "@/shared/lib/dates";
import { REPOSITORY } from "@/shared/lib/site";

const POLICIES = ["responsible-play", "terms", "privacy", "cookies"] as const;

export function Footer({ nextDraw }: { nextDraw: string | null }) {
  const t = useTranslations();
  const locale = useLocale();
  const link = "inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink";
  return (
    <footer className="mt-16 bg-stub lg:mt-24">
      <div className="page grid gap-6 py-10 text-sm text-soft md:grid-cols-[2fr_1fr]">
        <div className="max-w-[65ch] space-y-2">
          {nextDraw && (
            <p>
              {t("footer.color", { weekday: formatDay(nextDraw, locale, { weekday: "long" }) })}
            </p>
          )}
          {/* The only place for it, on every page: a game, no liability, no tie to the lottery. */}
          <p>{t("disclaimer.full")}</p>
          <p>{t("method.sections.limits.body")}</p>
        </div>
        <ul className="flex flex-wrap content-start gap-x-6 md:justify-end">
          {POLICIES.map((page) => (
            <li key={page}>
              <Link href={`/${page}`} className={link}>
                {t(`${page}.title`)}
              </Link>
            </li>
          ))}
          <li>
            <a href={REPOSITORY} className={link}>
              {t("footer.code")}
            </a>
          </li>
          <li>
            {/* Served by the engine: not a page of this app, so it needs a full load. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/docs" className={link}>
              {t("footer.api")}
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
