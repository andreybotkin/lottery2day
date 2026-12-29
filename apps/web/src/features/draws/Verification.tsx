import { useTranslations } from "next-intl";
import type { Draw } from "@/shared/api/types";

export function Verification({ draw }: { draw: Draw }) {
  const t = useTranslations("draws");
  const label =
    draw.verification === "confirmed"
      ? t("confirmed", { count: draw.sources.length })
      : t(draw.verification);
  return <span title={draw.sources.join(", ")}>{label}</span>;
}
