import { useTranslations } from "next-intl";
import type { HistoryEntry } from "@/shared/api/types";

const STYLE = {
  hit: "bg-day px-3 text-on-day",
  close: "border-[1.5px] border-day px-3 text-ink",
  miss: "text-soft",
} as const;

/** Tells a hit, a near miss and a miss apart by words and shape, not by colour alone. */
export function OutcomeBadge({ outcome }: { outcome: HistoryEntry["outcome"] }) {
  const t = useTranslations("history");
  return (
    <span className={`inline-block rounded-full text-sm font-semibold ${STYLE[outcome]}`}>
      {t(outcome)}
    </span>
  );
}
