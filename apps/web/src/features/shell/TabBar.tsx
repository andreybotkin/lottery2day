"use client";

import { useTranslations } from "next-intl";
import { useRef } from "react";
import { Link, usePathname } from "@/shared/i18n/navigation";
import { isCurrent, MAIN_LINKS, MORE_LINKS } from "./links";

const ICONS = {
  home: "M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3zM15 7v2m0 2v2m0 2v2",
  history:
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM18.4 5.6h.01",
  play: "M5 4h14v16H5zM9 8h.01M15 8h.01M12 12h.01M9 16h.01M15 16h.01",
  arena: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1.5 5 4 5m8-5h4c0 3-1.5 5-4 5m-4 3v4m-4 2h8",
  more: "M5 12h.01M12 12h.01M19 12h.01",
} as const;

const TAB =
  "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-xs font-semibold text-soft aria-[current=page]:text-day focus-visible:-outline-offset-4";

/** Navigation for a thumb. Wider screens show the links in the header instead. */
export function TabBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const more = useRef<HTMLDivElement>(null);
  const inMore = MORE_LINKS.some(([, href]) => isCurrent(pathname, href));
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {MAIN_LINKS.map(([key, href]) => (
          <li key={key}>
            <Link
              href={href}
              aria-current={isCurrent(pathname, href) ? "page" : undefined}
              className={TAB}
            >
              <Icon name={key} />
              {t(key === "history" ? "historyShort" : key)}
            </Link>
          </li>
        ))}
        <li>
          <button
            type="button"
            popoverTarget="more-pages"
            aria-current={inMore ? "page" : undefined}
            className={TAB}
          >
            <Icon name="more" />
            {t("more")}
          </button>
        </li>
      </ul>
      <div
        ref={more}
        id="more-pages"
        popover="auto"
        className="fixed inset-x-3 top-auto bottom-[calc(4.25rem+env(safe-area-inset-bottom))] m-0 w-auto rounded-2xl border-[1.5px] border-day bg-paper p-2 text-ink"
      >
        <ul>
          {MORE_LINKS.map(([key, href]) => (
            <li key={key}>
              <Link
                href={href}
                onClick={() => more.current?.hidePopover()}
                aria-current={isCurrent(pathname, href) ? "page" : undefined}
                className="flex min-h-13 items-center rounded-xl px-4 font-display text-xl aria-[current=page]:bg-stub"
              >
                {t(key)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-6 fill-none stroke-current">
      <path
        d={ICONS[name]}
        strokeWidth={name === "more" ? 3.2 : 1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
