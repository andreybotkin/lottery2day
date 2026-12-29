import { getTranslations } from "next-intl/server";
import { DrawCard } from "@/features/draws/DrawCard";
import { DrawTable } from "@/features/draws/DrawTable";
import { NumberChecker } from "@/features/draws/NumberChecker";
import { getDraws } from "@/shared/api/server";
import { Link } from "@/shared/i18n/navigation";
import { describe } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { PageHeader } from "@/shared/ui/PageHeader";

const PER_PAGE = 24;

interface Props {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "draws" });
  const { total } = await getDraws(1);
  return describe(locale, "/draws", t("title"), t("intro", { count: total }));
}

export default async function DrawsPage({ searchParams }: Props) {
  const t = await getTranslations("draws");
  const page = pageFrom((await searchParams).page);
  const [latest, { total, items }] = await Promise.all([
    getDraws(1),
    getDraws(PER_PAGE, (page - 1) * PER_PAGE),
  ]);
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
