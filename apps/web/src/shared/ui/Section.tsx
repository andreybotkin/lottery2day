import type { ReactNode } from "react";

interface SectionProps {
  title: string;
  help: string;
  children: ReactNode;
}

/** A part of a longer page, with a sentence that says how to read it. */
export function Section({ title, help, children }: SectionProps) {
  return (
    <section>
      <h2 className="text-3xl">{title}</h2>
      <p className="mt-2 mb-5 max-w-[65ch] text-soft">{help}</p>
      {children}
    </section>
  );
}
