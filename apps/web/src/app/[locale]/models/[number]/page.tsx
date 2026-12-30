import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { EditionFacts } from "@/features/archive/EditionFacts";
import { Passport } from "@/features/archive/Passport";
import { ForecastTicket } from "@/features/forecast/ForecastTicket";
import { HistoryExplorer } from "@/features/history/HistoryExplorer";
import { BoardTable } from "@/features/lab/BoardTable";
import { EdgeChart } from "@/features/lab/EdgeChart";
import { WeightCharts } from "@/features/lab/WeightCharts";
import {
  findEdition,
  findForecastOf,
  getBoard,
  getEdge,
  getForecast,
  getHistory,
} from "@/shared/api/server";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { formatDay, formatNumber } from "@/shared/lib/dates";
import { ARCHIVE } from "@/shared/lib/site";
import { Breadcrumbs } from "@/shared/ui/Breadcrumbs";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Section } from "@/shared/ui/Section";

interface Props {
  params: Promise<{ locale: Locale; number: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { locale, number } = await params;
  const [edition, { target_date }, t] = await Promise.all([
    findEdition(number),
    getForecast(),
    getTranslations({ locale, namespace: "archive" }),
  ]);
  if (!edition) return {};
  return searchMetadata(locale, `${ARCHIVE}/${number}`, "edition", {
    name: t("name", { number: edition.number, method: edition.method }),
    date: formatDay(target_date, locale),
  });
}

/** One version of the main forecast. The address never changes, so people can keep it. */
export default async function EditionPage({ params }: Props) {
  const { locale, number: address } = await params;
  const edition = await findEdition(address);
  if (!edition) notFound();
  const { number, method, refines, status } = edition;
  const { target_date: nextDraw } = await getForecast();
  const [t, forecast, history, edge, board] = await Promise.all([
    getTranslations(),
    findForecastOf(number, nextDraw),
    getHistory("consensus", "last2", number),
    getEdge(number),
    getBoard("last2", number),
  ]);
  const name = t("archive.name", { number, method });
  const date = formatDay(nextDraw, locale);
  return (
    <>
      <Breadcrumbs
        parent={{ name: t("archive.back"), path: ARCHIVE }}
        current={{ name, path: `${ARCHIVE}/${number}` }}
      />
      <PageHeader title={name}>
        <p>{t("archive.idea", { method })}</p>
        <p className="mt-2">
          {refines ? t("archive.refines", { number: refines }) : t("archive.story", { method })}
        </p>
        <div className="mt-3">
          <EditionFacts edition={edition} />
        </div>
      </PageHeader>
      <div className="space-y-12 lg:space-y-16">
        <div>
          {forecast ? (
            <ForecastTicket forecast={forecast} heading="h2" />
          ) : (
            <p>{t("archive.preparing", { date })}</p>
          )}
          {forecast && status !== "in_service" && (
            <p className="mt-4 max-w-[75ch] text-soft">{t("archive.unofficial", { number })}</p>
          )}
        </div>
        <Section title={t("archive.history")} help={t("archive.historyHelp")}>
          <HistoryExplorer initial={history} nextDraw={nextDraw} edition={number} />
        </Section>
        <Section
          title={t("lab.edge")}
          help={t("lab.edgeHelp", {
            proof: formatNumber(edge.proof_bits, locale, { maximumFractionDigits: 1 }),
          })}
        >
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
            <EdgeChart kind="live" points={edge.live} proof={edge.proof_bits} />
            <EdgeChart kind="simulated" points={edge.simulated} proof={edge.proof_bits} />
          </div>
        </Section>
        <Section title={`${t("archive.board")}: ${t("prizes.last2")}`} help={t("lab.boardHelp")}>
          <BoardTable board={board} />
        </Section>
        <Section
          title={`${t("archive.inside")}: ${t("prizes.last2")}`}
          help={t("lab.weightsHelp", { method })}
        >
          <WeightCharts weights={board.weights} />
        </Section>
        <Section title={t("archive.passport")} help={t("archive.passportHelp")}>
          <Passport edition={edition} nextDraw={nextDraw} />
        </Section>
      </div>
    </>
  );
}
