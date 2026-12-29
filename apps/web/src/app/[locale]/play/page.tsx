import { useTranslations } from "next-intl";
import { OracleGrid } from "@/features/oracles/OracleGrid";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { Disclaimer } from "@/shared/ui/Disclaimer";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  searchMetadata((await params).locale, "/play", "play");

export default function PlayPage() {
  const t = useTranslations("play");
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <OracleGrid />
      <Disclaimer className="mt-6 max-w-[75ch] text-soft" />
    </>
  );
}
