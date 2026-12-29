import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { DrawCard } from "@/features/draws/DrawCard";
import { DrawTable } from "@/features/draws/DrawTable";
import { NumberChecker } from "@/features/draws/NumberChecker";
import { getDrawDates, getDraws } from "@/shared/api/server";
import { Link } from "@/shared/i18n/navigation";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { siteUrl } from "@/shared/lib/site";
import { PageHeader } from "@/shared/ui/PageHeader";
import { StructuredData } from "@/shared/ui/StructuredData";

const PER_PAGE = 24;

interface Props {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params, searchParams }: Props) {
  const { locale } = await params;
  const page = pageFrom((await searchParams).page);
  const { total } = await getDraws(1);
  return page === 1
    ? searchMetadata(locale, "/draws", "draws", { count: total })
    : searchMetadata(locale, `/draws?page=${page}`, "drawsPage", { count: total, page });
}

export default async function DrawsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const t = await getTranslations("draws");
  const page = pageFrom((await searchParams).page);
  const [latest, { total, items }, dates] = await Promise.all([
    getDraws(1),
    getDraws(PER_PAGE, (page - 1) * PER_PAGE),
    getDrawDates(),
  ]);
  if (items.length === 0) notFound();
  const pages = Math.ceil(total / PER_PAGE);
  const turn = (to: number, label: string) => (
    <Link
      href={{ pathname: "/draws", query: { page: to } }}
      scroll={false}
      className="button-quiet"
    >
      {label}
    </Link>
  );
  return (
    <>
      <PageHeader title={t("title")}>{t("intro", { count: total })}</PageHeader>
      <StructuredData
        data={{
          "@type": "Dataset",
          name: t("dataset.name"),
          description: t("dataset.description", { count: total }),
          url: `${siteUrl()}/${locale}/draws`,
          inLanguage: locale,
          isAccessibleForFree: true,
          creator: { "@type": "Organization", name: "Lottery2Day", url: siteUrl() },
          spatialCoverage: "Thailand",
          temporalCoverage: `${dates.at(-1)}/${dates[0]}`,
          dateModified: dates[0],
          distribution: {
            "@type": "DataDownload",
            encodingFormat: "application/json",
            contentUrl: `${siteUrl()}/api/v1/winning-numbers`,
          },
        }}
      />
      <div className="space-y-14">
        {latest.items[0] && <DrawCard draw={latest.items[0]} />}
        <NumberChecker />
        <section>
          <h2 className="text-3xl">{t("all")}</h2>
          <DrawTable draws={items} />
          <nav className="mt-6 flex items-center gap-4">
            {page > 1 && turn(page - 1, t("newer"))}
            <span className="text-soft">{t("page", { page, pages })}</span>
            {page < pages && turn(page + 1, t("older"))}
          </nav>
        </section>
      </div>
    </>
  );
}

/** Reads a page number from the address. Anything unusable means the first page. */
function pageFrom(value: string | string[] | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 && page < 1000 ? page : 1;
}
