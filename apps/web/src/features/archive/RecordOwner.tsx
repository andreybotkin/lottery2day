import { useTranslations } from "next-intl";
import type { Edition } from "@/shared/api/types";
import { Link } from "@/shared/i18n/navigation";
import { ARCHIVE } from "@/shared/lib/site";
import { EditionLink } from "./EditionLink";

/** Says whose results are shown, because they change when another version takes over. */
export function RecordOwner({ edition }: { edition: Edition }) {
  const t = useTranslations("archive");
  return (
    <p className="mb-3 flex flex-wrap items-center gap-x-5">
      <span>
        {t("recordOf")} <EditionLink edition={edition} />
      </span>
      <Link
        href={ARCHIVE}
        className="inline-flex min-h-11 items-center text-soft underline underline-offset-4 hover:text-ink"
      >
        {t("others")}
      </Link>
    </p>
  );
}
