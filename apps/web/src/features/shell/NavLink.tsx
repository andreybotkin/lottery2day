"use client";

import type { ReactNode } from "react";
import { Link, usePathname } from "@/shared/i18n/navigation";

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="flex min-h-11 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap text-soft hover:text-ink aria-[current=page]:bg-paper aria-[current=page]:text-ink"
    >
      {children}
    </Link>
  );
}
