import { getTranslations } from "next-intl/server";
import { Arena } from "@/features/arena/Arena";
import { ORACLES } from "@/features/oracles/kinds";
import { getForecast, getStandings } from "@/shared/api/server";
import { pageMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { Disclaimer } from "@/shared/ui/Disclaimer";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = async ({ params }: Props) =>
  pageMetadata((await params).locale, "arena");

export default async function ArenaPage({ searchParams }: Props) {
  const [t, query, forecast, standings] = await Promise.all([
    getTranslations("arena"),
    searchParams,
    getForecast(),
    getStandings(),
  ]);
  const number = typeof query.number === "string" ? query.number : "";
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <Disclaimer className="mb-6 max-w-[75ch] text-soft max-lg:text-sm" />
      <Arena
        nextDraw={forecast.target_date}
        initialStandings={standings}
        suggestion={/^\d{6}$/.test(number) ? number : ""}
        origin={ORACLES.find((kind) => kind === query.origin) ?? "manual"}
      />
    </>
  );
}
