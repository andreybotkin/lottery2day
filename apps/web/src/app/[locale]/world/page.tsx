import { getTranslations } from "next-intl/server";
import { LotteryList } from "@/features/world/LotteryList";
import { getLotteries } from "@/shared/api/server";
import { pageMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { REPOSITORY } from "@/shared/lib/site";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  pageMetadata((await params).locale, "world");

export default async function WorldPage() {
  const [t, lotteries] = await Promise.all([getTranslations("world"), getLotteries()]);
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <LotteryList lotteries={lotteries} />
      <p className="mt-4 text-sm text-soft">{t("oddsHelp")}</p>
      <a href={`${REPOSITORY}/issues/new?template=lottery.yml`} className="mt-6 button-quiet">
        {t("propose")}
      </a>
    </>
  );
}
