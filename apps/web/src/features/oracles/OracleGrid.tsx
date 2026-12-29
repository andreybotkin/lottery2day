import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { ORACLES } from "./domain/reading";
import { slugOf } from "./kinds";
import { OracleSign } from "./OracleSign";

export function OracleGrid() {
  const t = useTranslations("play");
  return (
    <ul className="ticket grid grid-cols-2 overflow-hidden max-lg:-mx-4 max-lg:rounded-none lg:grid-cols-3">
      {ORACLES.map((kind) => (
        <li key={kind} className="-mt-px -ml-px border-t border-l border-dashed border-engraving">
          <Link
            href={`/play/${slugOf(kind)}`}
            className="flex h-full flex-col items-start p-4 transition-colors hover:bg-stub focus-visible:-outline-offset-4 lg:p-6"
          >
            <span className="flex h-24 origin-left scale-80 items-center lg:h-32 lg:scale-100">
              <OracleSign kind={kind} />
            </span>
            <span className="mt-2 font-display text-xl lg:mt-4 lg:text-2xl">
              {t(`${kind}.name`)}
            </span>
            <span className="text-sm text-soft lg:text-base">{t(`${kind}.teaser`)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
