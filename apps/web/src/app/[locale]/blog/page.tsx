import { getLocale, getTranslations } from "next-intl/server";
import { ArticleList } from "@/features/blog/ArticleList";
import { getArticles } from "@/shared/api/server";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { BLOG } from "@/shared/lib/site";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  searchMetadata((await params).locale, BLOG, "blog");

export default async function BlogPage() {
  const [t, articles] = await Promise.all([
    getTranslations("blog"),
    getLocale().then((locale) => getArticles(locale)),
  ]);
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <ArticleList articles={articles} />
    </>
  );
}
