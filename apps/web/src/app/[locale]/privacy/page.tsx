import { useTranslations } from "next-intl";
import { policyMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { PageHeader } from "@/shared/ui/PageHeader";
import { PolicySections, PolicyTable, policyLinks } from "@/shared/ui/Policy";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  policyMetadata((await params).locale, "privacy");

const DATA = ["logs", "assistants", "language", "oracles", "analytics", "email"] as const;

const SECTIONS = [
  "operator",
  "identifiers",
  "refusal",
  "recipients",
  "hosting",
  "google",
  "rights",
  "complaint",
  "age",
  "security",
  "changes",
] as const;

/** Follows section 23 of the Thai Personal Data Protection Act. See ADR 0012. */
export default function PrivacyPage() {
  const t = useTranslations("privacy");
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <PolicySections
        sections={SECTIONS.map((id) => ({
          id,
          title: t(`sections.${id}.title`),
          body: t.rich(`sections.${id}.body`, policyLinks),
        }))}
      />
      <PolicyTable
        title={t("table")}
        columns={[t("data"), t("purpose"), t("basis"), t("kept")]}
        rows={DATA.map((id) => [
          t(`rows.${id}.data`),
          t(`rows.${id}.purpose`),
          t(`rows.${id}.basis`),
          t(`rows.${id}.kept`),
        ])}
      />
      <p className="mt-8 text-sm text-soft">{t("updated")}</p>
    </>
  );
}
