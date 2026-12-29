import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { DrawCard } from "@/features/draws/DrawCard";
import { getForecastsOf } from "@/features/draws/forecasts";
import { OtherPrizes } from "@/features/draws/OtherPrizes";
import { getDraw, getDrawDates } from "@/shared/api/server";
import { Link } from "@/shared/i18n/navigation";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { formatDay } from "@/shared/lib/dates";
import { Breadcrumbs } from "@/shared/ui/Breadcrumbs";
import { Disclaimer } from "@/shared/ui/Disclaimer";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale; date: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { locale, date } = await params;
  if (!(await getDrawDates()).includes(date)) return {};
  const { prizes } = await getDraw(date);
  return searchMetadata(locale, `/draws/${date}`, "draw", {
    date: formatDay(date, locale),
    first: prizes.first?.join(", ") ?? "–",
    last2: prizes.last2?.join(", ") ?? "–",
    last3: prizes.last3?.join(", ") ?? "–",
  });
}

/** Everything about one draw at an address of its own. */
export default async function DrawPage({ params }: Props) {
  const { locale, date } = await params;
  const dates = await getDrawDates();
  const index = dates.indexOf(date);
  if (index === -1) notFound();
  const [t, draw, forecasts] = await Promise.all([
    getTranslations("draws"),
    getDraw(date),
    getForecastsOf(date),
  ]);
  const title = t("drawTitle", { date: formatDay(date, locale) });
  const turn = (to: string | undefined, label: string) =>
    to && (
      <Link href={`/draws/${to}`} className="button-quiet">
        {label}
      </Link>
    );
  return (
    <>
      <Breadcrumbs
        parent={{ name: t("title"), path: "/draws" }}
        current={{ name: title, path: `/draws/${date}` }}
      />
      <PageHeader title={title}>{t("official")}</PageHeader>
      <DrawCard draw={draw} forecasts={forecasts} />
      <div className="mt-10">
        <OtherPrizes draw={draw} />
      </div>
      <nav aria-label={t("all")} className="mt-10 flex flex-wrap gap-2">
        {turn(dates[index + 1], t("previousDraw"))}
        {turn(dates[index - 1], t("nextDraw"))}
      </nav>
      <Disclaimer className="mt-6 max-w-[75ch] text-soft" />
    </>
  );
}
