import { getTranslations } from "next-intl/server";
import { EditionList } from "@/features/archive/EditionList";
import { getEditions } from "@/shared/api/server";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { ARCHIVE } from "@/shared/lib/site";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  searchMetadata((await params).locale, ARCHIVE, "models");

export default async function ArchivePage() {
  const [t, editions] = await Promise.all([getTranslations("archive"), getEditions()]);
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <EditionList editions={editions} />
    </>
  );
}
