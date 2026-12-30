import { useTranslations } from "next-intl";
import type { ArticleSummary } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { BLOG } from "@/shared/lib/site";
import { ArticleFacts } from "./ArticleFacts";

export function ArticleList({ articles }: { articles: readonly ArticleSummary[] }) {
  const t = useTranslations("blog");
  if (articles.length === 0) return <p className="text-soft">{t("empty")}</p>;
  return (
    <ul className="max-w-[65ch]">
      {articles.map((article) => (
        <li
          key={article.slug}
          className="relative border-t border-rule py-6 first:border-t-0 first:pt-0"
        >
          <ArticleFacts article={article} />
          <h2 className="mt-1 text-2xl">
            <Link
              href={`${BLOG}/${article.slug}`}
              className="underline-offset-4 after:absolute after:inset-0 hover:underline"
            >
              {article.title}
            </Link>
          </h2>
          <p className="mt-2 text-soft">{article.summary}</p>
        </li>
      ))}
    </ul>
  );
}
