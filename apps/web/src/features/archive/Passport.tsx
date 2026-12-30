import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { Edition } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { formatDay, formatNumber } from "@/shared/lib/dates";
import { BLOG } from "@/shared/lib/site";

/** Where the blog tells how a method came about. */
const STORIES = { sum: `${BLOG}/adding-up-what-models-know`, vote: null } as const;

const LINK = "inline-flex min-h-11 items-center underline underline-offset-4";

interface PassportProps {
  edition: Edition;
  nextDraw: string;
}

/** What identifies a version for good. */
export function Passport({ edition, nextDraw }: PassportProps) {
  const t = useTranslations("archive");
  const locale = useLocale();
  const story = STORIES[edition.method];
  return (
    <>
      <dl className="grid gap-4 lg:grid-cols-2">
        <Fact name={t("published")}>
          {edition.published.map((day) => formatDay(day, locale)).join("; ") || t("notPublished")}
        </Fact>
        <Fact name={t("size")}>{formatNumber(edition.network_size, locale)}</Fact>
        <Fact name={t("fingerprint")}>{edition.fingerprint}</Fact>
      </dl>
      <p className="mt-3 flex flex-wrap gap-x-6">
        {story && (
          <Link href={story} className={LINK}>
            {t("read")}
          </Link>
        )}
        <a href={`/api/v1/forecasts/${nextDraw}?edition=${edition.number}`} className={LINK}>
          {t("data")}
        </a>
      </p>
    </>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-soft">{name}</dt>
      <dd className="break-all tabular-nums">{children}</dd>
    </div>
  );
}
