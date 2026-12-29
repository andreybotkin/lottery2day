import { useTranslations } from "next-intl";

/** A game, no liability, no connection with the lottery. Belongs next to every number we show. */
export function Disclaimer({ className }: { className?: string }) {
  return <p className={className}>{useTranslations("disclaimer")("full")}</p>;
}
