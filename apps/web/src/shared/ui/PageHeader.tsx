import type { ReactNode } from "react";

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="pt-4 pb-6 lg:pt-14 lg:pb-8">
      <h1 className="text-3xl lg:text-6xl">{title}</h1>
      {children && <div className="mt-2 max-w-[62ch] text-soft lg:mt-4 lg:text-lg">{children}</div>}
    </header>
  );
}
