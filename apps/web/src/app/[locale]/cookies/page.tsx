import { useTranslations } from "next-intl";
import { ConsentSettings } from "@/features/consent/ConsentSettings";
import { pageMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  pageMetadata((await params).locale, "cookies");

/** Everything the site may keep on a device. Add a row here with every new entry. */
const ENTRIES = [
  { id: "consent", name: "lottery2day.consent" },
  { id: "player", name: "lottery2day.player" },
  { id: "locale", name: "NEXT_LOCALE" },
  { id: "ga", name: "_ga, _ga_*" },
] as const;

const SECTIONS = ["necessary", "analytics", "advertising", "arena", "change"] as const;

export default function CookiesPage() {
  const t = useTranslations("cookies");
  const tracked = Boolean(process.env.GTM_CONTAINER_ID);
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      {tracked && <ConsentSettings />}
      <div className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-2">
        {SECTIONS.map((section) => (
          <section key={section}>
            <h2 className="text-2xl">{t(`sections.${section}.title`)}</h2>
            <p className="mt-2 max-w-[65ch]">{t(`sections.${section}.body`)}</p>
          </section>
        ))}
      </div>
      <h2 className="mt-12 text-2xl">{t("table")}</h2>
      <div className="mt-3">
        <table className="w-full text-left">
          <thead className="text-sm text-soft max-lg:sr-only">
            <tr>
              <th className="py-2 pr-6 font-semibold">{t("name")}</th>
              <th className="py-2 pr-6 font-semibold">{t("purpose")}</th>
              <th className="py-2 font-semibold">{t("lifetime")}</th>
            </tr>
          </thead>
          <tbody>
            {ENTRIES.map(({ id, name }) => (
              <tr key={id} className="border-t border-rule align-top max-lg:block max-lg:py-3">
                <th
                  scope="row"
                  className="font-semibold max-lg:block lg:py-3 lg:pr-6 lg:whitespace-nowrap"
                >
                  {name}
                </th>
                <td className="max-lg:block lg:py-3 lg:pr-6">{t(`entries.${id}.purpose`)}</td>
                <td className="max-lg:block max-lg:text-sm max-lg:text-soft lg:py-3">
                  {t(`entries.${id}.lifetime`)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-8 text-sm text-soft">{t("updated")}</p>
    </>
  );
}
