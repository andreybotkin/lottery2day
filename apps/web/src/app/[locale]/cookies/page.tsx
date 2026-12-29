import { useTranslations } from "next-intl";
import { ConsentSettings } from "@/features/consent/ConsentSettings";
import { policyMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { PageHeader } from "@/shared/ui/PageHeader";
import { PolicySections, PolicyTable, policyLinks } from "@/shared/ui/Policy";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  policyMetadata((await params).locale, "cookies");

/** Everything the site may keep on a device. Add a row here with every new entry. */
const ENTRIES = [
  { id: "consent", name: "lottery2day.consent" },
  { id: "age", name: "lottery2day.age" },
  { id: "locale", name: "lottery2day.locale" },
  { id: "ga", name: "_ga, _ga_*" },
] as const;

const SECTIONS = ["necessary", "analytics", "advertising", "typed", "change"] as const;

export default function CookiesPage() {
  const t = useTranslations("cookies");
  const tracked = Boolean(process.env.GTM_CONTAINER_ID);
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      {tracked && <ConsentSettings />}
      <PolicySections
        sections={SECTIONS.map((id) => ({
          id,
          title: t(`sections.${id}.title`),
          body: t.rich(`sections.${id}.body`, policyLinks),
        }))}
      />
      <PolicyTable
        title={t("table")}
        columns={[t("name"), t("purpose"), t("lifetime")]}
        rows={ENTRIES.map(({ id, name }) => [
          name,
          t(`entries.${id}.purpose`),
          t(`entries.${id}.lifetime`),
        ])}
      />
      <p className="mt-8 text-sm text-soft">{t("updated")}</p>
    </>
  );
}
