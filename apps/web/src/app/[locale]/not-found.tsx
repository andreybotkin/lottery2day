import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { PageHeader } from "@/shared/ui/PageHeader";

export default function NotFound() {
  const t = useTranslations("errors");
  return (
    <>
      <PageHeader title={t("notFound")} />
      <Link href="/" className="button-primary">
        {t("home")}
      </Link>
    </>
  );
}
