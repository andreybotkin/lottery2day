import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { oracleFrom } from "@/features/oracles/kinds";
import { OracleTable } from "@/features/oracles/OracleTable";
import { latestAdultBirthday } from "@/shared/lib/dates";
import { getForecast } from "@/shared/api/server";
import { Link } from "@/shared/i18n/navigation";
import { describe } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale; oracle: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { locale, oracle } = await params;
  const kind = oracleFrom(oracle);
  if (!kind) return {};
  const t = await getTranslations({ locale, namespace: "play" });
  return describe(locale, `/play/${oracle}`, t(`${kind}.name`), t(`${kind}.teaser`));
}

export default async function OraclePage({ params }: Props) {
  const kind = oracleFrom((await params).oracle);
  if (!kind) notFound();
  const t = await getTranslations("play");
  const { consensus, target_date } = await getForecast();
  return (
    <>
      <PageHeader title={t(`${kind}.name`)}>{t(`${kind}.teaser`)}</PageHeader>
      <OracleTable
        kind={kind}
        consensus={consensus.first ?? []}
        draw={target_date}
        latestBirthday={latestAdultBirthday(new Date())}
      />
      <Link href="/play" className="mt-6 button-quiet">
        {t("back")}
      </Link>
    </>
  );
}
