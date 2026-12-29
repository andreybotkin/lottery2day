import { useLocale } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { siteUrl } from "@/shared/lib/site";
import { StructuredData } from "./StructuredData";

interface BreadcrumbsProps {
  parent: { name: string; path: string };
  current: { name: string; path: string };
}

/** The way back to the overview, for people and for search engines. */
export function Breadcrumbs({ parent, current }: BreadcrumbsProps) {
  const locale = useLocale();
  return (
    <>
      <Link
        href={parent.path}
        className="-mb-3 inline-flex min-h-11 items-center text-sm text-soft underline underline-offset-4 hover:text-ink lg:mt-6 lg:-mb-10"
      >
        {parent.name}
      </Link>
      <StructuredData
        data={{
          "@type": "BreadcrumbList",
          itemListElement: [parent, current].map(({ name, path }, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name,
            item: `${siteUrl()}/${locale}${path}`,
          })),
        }}
      />
    </>
  );
}
