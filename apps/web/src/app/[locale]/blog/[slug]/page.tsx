import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/features/blog/ArticleBody";
import { ArticleFacts } from "@/features/blog/ArticleFacts";
import { findArticle } from "@/shared/api/server";
import { articleMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { BLOG, siteUrl } from "@/shared/lib/site";
import { Breadcrumbs } from "@/shared/ui/Breadcrumbs";
import { PageHeader } from "@/shared/ui/PageHeader";
import { StructuredData } from "@/shared/ui/StructuredData";

interface Props {
  params: Promise<{ locale: Locale; slug: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const article = await findArticle(slug, locale);
  return article ? articleMetadata(locale, `${BLOG}/${slug}`, article.title, article.summary) : {};
}

export default async function ArticlePage({ params }: Props) {
  const { locale, slug } = await params;
  const [t, article] = await Promise.all([getTranslations("blog"), findArticle(slug, locale)]);
  if (!article) notFound();
  const path = `${BLOG}/${slug}`;
  return (
    <article>
      <Breadcrumbs
        parent={{ name: t("back"), path: BLOG }}
        current={{ name: article.title, path }}
      />
      <StructuredData
        data={{
          "@type": "BlogPosting",
          headline: article.title,
          description: article.summary,
          datePublished: article.published_on,
          inLanguage: locale,
          url: `${siteUrl()}/${locale}${path}`,
        }}
      />
      <PageHeader title={article.title}>
        <p>{article.summary}</p>
        <div className="mt-3">
          <ArticleFacts article={article} />
        </div>
      </PageHeader>
      <ArticleBody markdown={article.body} />
    </article>
  );
}
