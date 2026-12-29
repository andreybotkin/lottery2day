import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { oracleFrom, slugOf } from "@/features/oracles/kinds";
import { DREAMS } from "@/features/oracles/domain/personal";
import { DreamBook } from "@/features/oracles/DreamBook";
import { loadMeanings } from "@/features/oracles/meanings";
import { OracleTable } from "@/features/oracles/OracleTable";
import { latestAdultBirthday } from "@/shared/lib/dates";
import { getForecast } from "@/shared/api/server";
import { Link } from "@/shared/i18n/navigation";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { Breadcrumbs } from "@/shared/ui/Breadcrumbs";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale; oracle: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { locale, oracle } = await params;
  const kind = oracleFrom(oracle);
  if (!kind) return {};
  return searchMetadata(locale, `/play/${oracle}`, kind, { count: DREAMS.length });
}

export default async function OraclePage({ params }: Props) {
  const { locale, oracle } = await params;
  const kind = oracleFrom(oracle);
  if (!kind) notFound();
  const t = await getTranslations("play");
  const { picks, target_date } = await getForecast();
  const forecast = picks.consensus?.first?.[0];
  if (!forecast) throw new Error("The engine has no main forecast for the first prize");
  return (
    <>
      <Breadcrumbs
        parent={{ name: t("title"), path: "/play" }}
        current={{ name: t(`${kind}.name`), path: `/play/${slugOf(kind)}` }}
      />
      <PageHeader title={t(`${kind}.name`)}>{t(`${kind}.teaser`)}</PageHeader>
      <OracleTable
        kind={kind}
        forecast={forecast}
        draw={target_date}
        meanings={await loadMeanings(kind, locale)}
        latestBirthday={latestAdultBirthday(new Date())}
      />
      {kind === "dream" && <DreamBook />}
      <Link href="/play" className="mt-6 button-quiet">
        {t("back")}
      </Link>
    </>
  );
}
