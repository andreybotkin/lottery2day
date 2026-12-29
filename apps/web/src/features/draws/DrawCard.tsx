import { useLocale, useTranslations } from "next-intl";
import type { Draw } from "@/shared/api/types";
import { formatDay } from "@/shared/lib/dates";
import { Verification } from "./Verification";

const SIDE_PRIZES = ["front3", "last3", "last2"] as const;

export function DrawCard({ draw }: { draw: Draw }) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <article className="ticket overflow-hidden max-lg:-mx-4 max-lg:rounded-none md:grid md:grid-cols-[1fr_1fr]">
      <div className="p-4 lg:p-8">
        <h3 className="text-xl">{formatDay(draw.held_on, locale)}</h3>
        <p className="mt-5 text-sm text-soft">{t("prizes.first")}</p>
        <p className="mt-1 numerals text-[17vw] md:text-7xl">{draw.prizes.first?.[0]}</p>
        <p className="mt-5 text-sm">
          <Verification draw={draw} />
        </p>
      </div>
      <dl className="flex flex-wrap content-center justify-between gap-x-4 gap-y-4 bg-stub p-4 lg:justify-start lg:gap-x-10 lg:p-8">
        {SIDE_PRIZES.map((prize) => (
          <div key={prize}>
            <dt className="text-xs text-soft lg:text-sm">{t(`prizes.${prize}`)}</dt>
            <dd className="mt-1 numerals text-[7vw] md:text-4xl">
              {draw.prizes[prize]?.join(" ") ?? "–"}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
