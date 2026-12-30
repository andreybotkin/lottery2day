import { useTranslations } from "next-intl";
import type { Edition } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { ARCHIVE } from "@/shared/lib/site";

/** The name of a version, leading to its page. */
export function EditionLink({ edition }: { edition: Edition }) {
  const t = useTranslations("archive");
  const { number, method } = edition;
  return (
    <Link
      href={`${ARCHIVE}/${number}`}
      className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
    >
      {t("name", { number, method })}
    </Link>
  );
}
