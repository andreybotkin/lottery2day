import { useTranslations } from "next-intl";
import type { Draw, Prize } from "@/shared/api/types";

const OTHERS = ["near_first", "second", "third", "fourth", "fifth"] as const satisfies Prize[];

/** The prizes below the ones that the forecasts are about. */
export function OtherPrizes({ draw }: { draw: Draw }) {
  const t = useTranslations();
  const known = OTHERS.filter((prize) => draw.prizes[prize]?.length);
  if (known.length === 0) return <p className="text-soft">{t("draws.incomplete")}</p>;
  return (
    <div className="space-y-8">
      {known.map((prize) => (
        <section key={prize}>
          <h2 className="text-xl">{t(`prizes.${prize}`)}</h2>
          <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-x-3 gap-y-1 text-lg tabular-nums">
            {draw.prizes[prize]?.map((number) => (
              <li key={number}>{number}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
