import type { ReactNode } from "react";

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="pt-10 pb-8 md:pt-16">
      <h1 className="text-4xl md:text-6xl">{title}</h1>
      {children && <div className="mt-4 max-w-[62ch] text-lg text-soft">{children}</div>}
    </header>
  );
}
