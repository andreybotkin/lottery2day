import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Audit } from "@/features/lab/Audit";
import { BoardTable } from "@/features/lab/BoardTable";
import { FrequencyMap } from "@/features/lab/FrequencyMap";
import { Training } from "@/features/lab/Training";
import { WeightCharts } from "@/features/lab/WeightCharts";
import { getBoard, getStatistics, getTraining } from "@/shared/api/server";
import { isTarget, TARGETS } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { pageMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { formatDay } from "@/shared/lib/dates";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = async ({ params }: Props) =>
  pageMetadata((await params).locale, "lab");

export default async function LabPage({ searchParams }: Props) {
  const { prize } = await searchParams;
  const target = isTarget(prize) ? prize : "last2";
  const [t, locale, board, statistics, training] = await Promise.all([
    getTranslations(),
    getLocale(),
    getBoard(target),
    getStatistics(),
    getTraining(),
  ]);
  return (
    <>
      <PageHeader title={t("lab.title")}>{t("lab.intro")}</PageHeader>
      <nav aria-label={t("history.prize")} className="mb-8 flex flex-wrap gap-1.5">
        {TARGETS.map((value) => (
          <Link
            key={value}
            href={{ pathname: "/lab", query: { prize: value } }}
            scroll={false}
            aria-current={value === target ? "true" : undefined}
            className="button-quiet min-h-10 px-4 text-sm aria-[current=true]:border-day aria-[current=true]:bg-day aria-[current=true]:text-on-day"
          >
            {t(`prizes.${value}`)}
          </Link>
        ))}
      </nav>
      <div className="space-y-16">
        <Section title={t("lab.board")} help={t("lab.boardHelp")}>
          <BoardTable board={board} />
        </Section>
        <Section title={t("lab.weights")} help={t("lab.weightsHelp")}>
          <WeightCharts weights={board.weights} />
        </Section>
        <Section
          title={t("lab.frequencies")}
          help={t("lab.frequenciesHelp", { date: formatDay(statistics.first_draw, locale) })}
        >
          <div className="overflow-x-auto">
            <div className="min-w-lg">
              <FrequencyMap target={target} counts={statistics.frequencies[target] ?? []} />
            </div>
          </div>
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

function Section(props: { title: string; help: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-3xl">{props.title}</h2>
      <p className="mt-2 mb-5 max-w-[65ch] text-soft">{props.help}</p>
      {props.children}
    </section>
  );
}
