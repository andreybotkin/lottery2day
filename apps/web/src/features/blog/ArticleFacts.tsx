import { useLocale, useTranslations } from "next-intl";
import type { ArticleSummary } from "@/shared/api/types";
import { formatDay } from "@/shared/lib/dates";

/** When it was tried and how it ended. */
export function ArticleFacts({ article }: { article: ArticleSummary }) {
  const t = useTranslations("blog");
  const locale = useLocale();
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm text-soft">
      <time dateTime={article.published_on}>{formatDay(article.published_on, locale)}</time>
      <span className="font-semibold text-ink">{t("finding", { finding: article.finding })}</span>
    </p>
  );
}
