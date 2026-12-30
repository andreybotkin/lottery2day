import { getLocale, getTranslations } from "next-intl/server";
import { Audit } from "@/features/lab/Audit";
import { BoardTable } from "@/features/lab/BoardTable";
import { EdgeChart } from "@/features/lab/EdgeChart";
import { FrequencyMap } from "@/features/lab/FrequencyMap";
import { Training } from "@/features/lab/Training";
import { WeightCharts } from "@/features/lab/WeightCharts";
import { RecordOwner } from "@/features/archive/RecordOwner";
import {
  getBoard,
  getEdge,
  getEditions,
  getForecast,
  getStatistics,
  getTraining,
} from "@/shared/api/server";
import { isTarget, TARGETS_BY_CHANCE } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { formatDay, formatNumber } from "@/shared/lib/dates";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Section } from "@/shared/ui/Section";

interface Props {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = async ({ params }: Props) =>
  searchMetadata((await params).locale, "/lab", "lab");

export default async function LabPage({ searchParams }: Props) {
  const { prize } = await searchParams;
  const target = isTarget(prize) ? prize : "last2";
  const [t, locale, board, edge, statistics, training, forecast, editions] = await Promise.all([
    getTranslations(),
    getLocale(),
    getBoard(target),
    getEdge(),
    getStatistics(),
    getTraining(),
    getForecast(),
    getEditions(),
  ]);
  const author = editions.find(({ number }) => number === forecast.edition);
  return (
    <>
      <PageHeader title={t("lab.title")}>{t("lab.intro")}</PageHeader>
      {author && <RecordOwner edition={author} />}
      <nav aria-label={t("history.prize")} className="strip mb-8 [--bleed:1rem]">
        {TARGETS_BY_CHANCE.map((value) => (
          <Link
            key={value}
            href={{ pathname: "/lab", query: { prize: value } }}
            scroll={false}
            aria-current={value === target ? "true" : undefined}
            className="chip aria-[current=true]:border-day aria-[current=true]:bg-day aria-[current=true]:text-on-day"
          >
            {t(`prizes.${value}`)}
          </Link>
        ))}
      </nav>
      <div className="space-y-12 lg:space-y-16">
        <Section title={t("lab.board")} help={t("lab.boardHelp")}>
          <BoardTable board={board} />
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
        <Section
          title={t("lab.weights")}
          help={t("lab.weightsHelp", { method: author?.method ?? "sum" })}
        >
          <WeightCharts weights={board.weights} />
        </Section>
        <Section
          title={t("lab.frequencies")}
          help={t("lab.frequenciesHelp", { date: formatDay(statistics.first_draw, locale) })}
        >
          <FrequencyMap target={target} counts={statistics.frequencies[target] ?? []} />
        </Section>
        <section>
          <h2 className="text-3xl">{t("lab.audit")}</h2>
          <Audit statistics={statistics} />
        </section>
        <section>
          <h2 className="text-3xl">{t("lab.training")}</h2>
          <p className="mt-2 max-w-[65ch] text-soft">{t("lab.trainingHelp")}</p>
          <Training log={training} />
        </section>
      </div>
    </>
  );
}
