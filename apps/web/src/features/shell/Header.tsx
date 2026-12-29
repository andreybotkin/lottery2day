import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { Rosette } from "@/shared/ui/Rosette";
import { LocaleSwitch } from "./LocaleSwitch";
import { NavLink } from "./NavLink";

const LINKS = [
  ["home", "/"],
  ["history", "/history"],
  ["play", "/play"],
  ["arena", "/arena"],
  ["lab", "/lab"],
  ["draws", "/draws"],
  ["world", "/world"],
  ["method", "/method"],
] as const;

export function Header() {
  const t = useTranslations();
  return (
    <header className="page flex flex-wrap items-center gap-x-8 gap-y-2 pt-4">
      <Link href="/" className="flex items-center gap-2 py-2 numerals text-xl">
        <Rosette className="size-9" petals={8} />
        {t("site.name")}
      </Link>
      <div className="ml-auto md:order-last">
        <LocaleSwitch />
      </div>
      <nav
        aria-label={t("nav.label")}
        className="-mx-4 w-screen overflow-x-auto px-4 md:mx-0 md:w-auto md:flex-1 md:px-0"
      >
        <ul className="flex gap-1">
          {LINKS.map(([key, href]) => (
            <li key={key}>
              <NavLink href={href}>{t(`nav.${key}`)}</NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
