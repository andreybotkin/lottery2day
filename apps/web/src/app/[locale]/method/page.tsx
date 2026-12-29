import { useTranslations } from "next-intl";
import { searchMetadata } from "@/shared/i18n/metadata";
import type { Locale } from "@/shared/i18n/routing";
import { REPOSITORY, siteUrl } from "@/shared/lib/site";
import { Disclaimer } from "@/shared/ui/Disclaimer";
import { PageHeader } from "@/shared/ui/PageHeader";

interface Props {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({ params }: Props) =>
  searchMetadata((await params).locale, "/method", "method");

const SECTIONS = ["data", "models", "weights", "seal", "simulation", "limits"] as const;

const verification = (url: string) => `curl -s ${url}/api/v1/forecasts/current | python3 -c '
import hashlib, json, sys
forecast = json.load(sys.stdin)
sealed = {key: forecast[key] for key in
          ("target_date", "based_on", "picks", "weights", "consensus")}
text = json.dumps(sealed, sort_keys=True, separators=(",", ":"))
print(hashlib.sha256(text.encode()).hexdigest() == forecast["seal"])'`;

export default function MethodPage() {
  const t = useTranslations("method");
  const disclaimer = useTranslations("disclaimer");
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <section id="disclaimer" className="ticket mb-12 p-5 sm:p-8">
        <h2 className="text-2xl">{disclaimer("title")}</h2>
        <Disclaimer className="mt-2 max-w-[75ch] text-lg" />
      </section>
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
        {SECTIONS.map((section) => (
          <section key={section} id={section}>
            <h2 className="text-2xl">{t(`sections.${section}.title`)}</h2>
            <p className="mt-2 max-w-[65ch]">{t(`sections.${section}.body`)}</p>
          </section>
        ))}
      </div>
      <section className="ticket mt-14 p-5 sm:p-8">
        <h2 className="text-2xl">{t("verify")}</h2>
        <p className="mt-2 max-w-[65ch]">{t("verifyBody")}</p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-stub p-4 text-sm" tabIndex={0}>
          <code>{verification(siteUrl())}</code>
        </pre>
        <a href={REPOSITORY} className="mt-5 button-quiet">
          {t("code")}
        </a>
      </section>
      <section id="ai" className="mt-14">
        <h2 className="text-2xl">{t("ai")}</h2>
        <p className="mt-2 max-w-[65ch]">{t("aiBody")}</p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-stub p-4 text-sm" tabIndex={0}>
          <code>{`${siteUrl()}/mcp`}</code>
        </pre>
        <p className="mt-4 max-w-[65ch] text-soft">{t("aiRules")}</p>
      </section>
    </>
  );
}
