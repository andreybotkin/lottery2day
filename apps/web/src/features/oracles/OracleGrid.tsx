import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { ORACLES, slugOf } from "./kinds";
import { OracleSign } from "./OracleSign";

export function OracleGrid() {
  const t = useTranslations("play");
  return (
    <ul className="ticket grid overflow-hidden sm:grid-cols-2 lg:grid-cols-3">
      {ORACLES.map((kind) => (
        <li key={kind} className="-mt-px -ml-px border-t border-l border-dashed border-engraving">
          <Link
            href={`/play/${slugOf(kind)}`}
            className="flex h-full flex-col items-start p-6 transition-colors hover:bg-stub focus-visible:-outline-offset-4"
          >
            <span className="flex h-32 items-center">
              <OracleSign kind={kind} />
            </span>
            <span className="mt-4 font-display text-2xl">{t(`${kind}.name`)}</span>
            <span className="text-soft">{t(`${kind}.teaser`)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
