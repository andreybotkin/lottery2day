"use client";

import type { ReactNode } from "react";
import { Link, usePathname } from "@/shared/i18n/navigation";
import { isCurrent } from "./links";

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <Link
      href={href}
      aria-current={isCurrent(pathname, href) ? "page" : undefined}
      className="flex min-h-11 items-center rounded-full px-2 text-sm font-semibold whitespace-nowrap text-soft hover:text-ink aria-[current=page]:bg-paper aria-[current=page]:text-ink xl:px-3"
    >
      {children}
    </Link>
  );
}
