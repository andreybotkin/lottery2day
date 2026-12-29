import { useTranslations } from "next-intl";
import { policyMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { Disclaimer } from "@/shared/ui/Disclaimer";
import { PageHeader } from "@/shared/ui/PageHeader";
import { PolicySections, policyLinks } from "@/shared/ui/Policy";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  policyMetadata((await params).locale, "terms");

const SECTIONS = [
  "operator",
  "money",
  "age",
  "forecasts",
  "fair",
  "licence",
  "availability",
  "liability",
  "data",
  "changes",
] as const;

export default function TermsPage() {
  const t = useTranslations("terms");
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <Disclaimer className="max-w-[75ch] text-lg" />
      <PolicySections
        sections={SECTIONS.map((id) => ({
          id,
          title: t(`sections.${id}.title`),
          body: t.rich(`sections.${id}.body`, policyLinks),
        }))}
      />
      <p className="mt-8 text-sm text-soft">{t("updated")}</p>
    </>
  );
}
