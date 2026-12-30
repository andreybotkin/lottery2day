import { getTranslations } from "next-intl/server";
import { HistoryExplorer } from "@/features/history/HistoryExplorer";
import { RecordOwner } from "@/features/archive/RecordOwner";
import { getEditions, getForecast, getHistory } from "@/shared/api/server";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  searchMetadata((await params).locale, "/history", "history");

export default async function HistoryPage() {
  const [t, history, forecast, editions] = await Promise.all([
    getTranslations("history"),
    getHistory("consensus", "last2"),
    getForecast(),
    getEditions(),
  ]);
  const author = editions.find(({ number }) => number === forecast.edition);
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      {author && <RecordOwner edition={author} />}
      <HistoryExplorer initial={history} nextDraw={forecast.target_date} />
    </>
  );
}
