import { useLocale, useTranslations } from "next-intl";
import type { Statistics } from "@/shared/api/types";
import { formatNumber } from "@/shared/lib/dates";

export function Audit({ statistics }: { statistics: Statistics }) {
  const t = useTranslations();
  const locale = useLocale();
  const { audit, draws } = statistics;
  const odd = audit.filter((check) => check.suspicious);
  const total = audit.length;
  return (
    <>
      <p className="mt-2 max-w-[65ch] text-lg">
        {odd.length === 0
          ? t("lab.auditFair", { total, draws })
          : t("lab.auditOdd", { odd: odd.length, total, draws })}
      </p>
      <ul className="mt-3 space-y-1">
        {odd.map(({ check, target, position, p_value }) => (
          <li key={check + target + position}>
            {t("lab.auditDetail", {
              check,
              prize: t(`prizes.${target}`),
              position: position + 1,
              p: formatNumber(p_value, locale, { maximumSignificantDigits: 2 }),
            })}
          </li>
        ))}
      </ul>
    </>
  );
}
