"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/shared/ui/PageHeader";

export default function ErrorPage() {
  const t = useTranslations("errors");
  return (
    <>
      <PageHeader title={t("title")}>{t("body")}</PageHeader>
      <button type="button" className="button-primary" onClick={() => location.reload()}>
        {t("retry")}
      </button>
    </>
  );
}
