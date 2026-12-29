import type { ReactNode } from "react";
import { Link } from "@/shared/i18n/navigation";
import { CONTACT } from "@/shared/lib/site";

const link = "font-semibold underline underline-offset-4";

/** What the policy texts may refer to: the contact address and each other. */
export const policyLinks = {
  email: () => (
    <a href={`mailto:${CONTACT}`} className={link}>
      {CONTACT}
    </a>
  ),
  arena: (text: ReactNode) => (
    <Link href="/arena" className={link}>
      {text}
    </Link>
  ),
  cookies: (text: ReactNode) => (
    <Link href="/cookies" className={link}>
      {text}
    </Link>
  ),
  privacy: (text: ReactNode) => (
    <Link href="/privacy" className={link}>
      {text}
    </Link>
  ),
  terms: (text: ReactNode) => (
    <Link href="/terms" className={link}>
      {text}
    </Link>
  ),
  responsible: (text: ReactNode) => (
    <Link href="/responsible-play" className={link}>
      {text}
    </Link>
  ),
  hotline: (text: ReactNode) => (
    <a href="tel:1323" className={link}>
      {text}
    </a>
  ),
  therapy: (text: ReactNode) => (
    <a href="https://gamblingtherapy.org/" className={link}>
      {text}
    </a>
  ),
};

interface PolicySection {
  id: string;
  title: string;
  body: ReactNode;
}

export function PolicySections({ sections }: { sections: readonly PolicySection[] }) {
  return (
    <div className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-2">
      {sections.map(({ id, title, body }) => (
        <section key={id} id={id}>
          <h2 className="text-2xl">{title}</h2>
          <p className="mt-2 max-w-[65ch]">{body}</p>
        </section>
      ))}
    </div>
  );
}

interface PolicyTableProps {
  title: string;
  columns: readonly string[];
  /** The first cell names the row. */
  rows: readonly (readonly [string, ...string[]])[];
}

/** A table on a wide screen, a list of entries with small labels on a phone. */
export function PolicyTable({ title, columns, rows }: PolicyTableProps) {
  return (
    <section className="mt-12">
      <h2 className="text-2xl">{title}</h2>
      <table className="mt-3 w-full text-left">
        <thead className="text-sm text-soft max-lg:sr-only">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="py-2 pr-6 font-semibold last:pr-0">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name} className="border-t border-rule align-top max-lg:block max-lg:py-4">
              <th scope="row" className="font-semibold max-lg:block lg:max-w-64 lg:py-3 lg:pr-6">
                {name}
              </th>
              {cells.map((cell, index) => (
                <td key={index} className="max-lg:mt-2 max-lg:block lg:py-3 lg:pr-6 lg:last:pr-0">
                  <span aria-hidden className="block text-sm text-soft lg:hidden">
                    {columns[index + 1]}
                  </span>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
