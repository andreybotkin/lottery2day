import { useLocale, useTranslations } from "next-intl";
import type { Edition } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { formatNumber } from "@/shared/lib/dates";
import { ARCHIVE } from "@/shared/lib/site";
import { EditionFacts } from "./EditionFacts";

const COMPARED = ["last2", "last3"] as const;

export function EditionList({ editions }: { editions: readonly Edition[] }) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <ul className="max-w-[65ch]">
      {editions.map((edition) => (
        <li
          key={edition.number}
          className="relative border-t border-rule py-6 first:border-t-0 first:pt-0"
        >
          <EditionFacts edition={edition} />
          <h2 className="mt-1 text-2xl">
            <Link
              href={`${ARCHIVE}/${edition.number}`}
              className="underline-offset-4 after:absolute after:inset-0 hover:underline"
            >
              {t("archive.name", { number: edition.number, method: edition.method })}
            </Link>
          </h2>
          <p className="mt-2 text-soft">
            {edition.refines
              ? t("archive.refines", { number: edition.refines })
              : t("archive.idea", { method: edition.method })}
          </p>
          <ul className="mt-3 space-y-1 tabular-nums">
            {COMPARED.map((prize) => {
              const tally = edition.results[prize]?.simulated;
              return (
                tally && (
                  <li key={prize}>
                    {t("archive.hits", {
                      prize: t(`prizes.${prize}`),
                      hits: tally.hits,
                      draws: tally.draws,
                      expected: formatNumber(tally.expected_hits, locale, {
                        maximumFractionDigits: 0,
                      }),
                    })}
                  </li>
                )
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}
