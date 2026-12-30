import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { Rosette } from "@/shared/ui/Rosette";
import { MAIN_LINKS, MORE_LINKS } from "./links";
import { LocaleSwitch } from "./LocaleSwitch";
import { NavLink } from "./NavLink";

export function Header() {
  const t = useTranslations();
  return (
    <header className="page flex items-center gap-4 py-2 lg:pt-4 xl:gap-8">
      <Link href="/" className="flex min-h-11 items-center gap-2 numerals text-xl">
        <Rosette className="size-9" petals={8} />
        {t("site.name")}
      </Link>
      <nav aria-label={t("nav.label")} className="hidden lg:block">
        <ul className="flex gap-1">
          {[...MAIN_LINKS, ...MORE_LINKS].map(([key, href]) => (
            <li key={key}>
              <NavLink href={href}>{t(`nav.${key}`)}</NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-auto">
        <LocaleSwitch />
      </div>
    </header>
  );
}
