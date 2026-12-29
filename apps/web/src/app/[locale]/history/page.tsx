import { getTranslations } from "next-intl/server";
import { HistoryExplorer } from "@/features/history/HistoryExplorer";
import { getForecast, getHistory } from "@/shared/api/server";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { Disclaimer } from "@/shared/ui/Disclaimer";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  searchMetadata((await params).locale, "/history", "history");

export default async function HistoryPage() {
  const [t, history, forecast] = await Promise.all([
    getTranslations("history"),
    getHistory("consensus", "last2"),
    getForecast(),
  ]);
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <HistoryExplorer initial={history} nextDraw={forecast.target_date} />
      <Disclaimer className="mt-6 max-w-[75ch] text-soft" />
    </>
  );
}
