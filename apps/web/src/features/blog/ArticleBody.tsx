import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/** The page already has its h1, so articles start with h2. HTML inside Markdown is not rendered. */
const COMPONENTS: Components = {
  h1: ({ children }) => <h2 className="mt-10 text-2xl">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-10 text-2xl">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-8 text-xl">{children}</h3>,
  p: ({ children }) => <p className="mt-4">{children}</p>,
  a: ({ href, children }) => (
    <a href={href} className="underline underline-offset-4">
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="mt-4 list-disc space-y-1 pl-6">{children}</ul>,
  ol: ({ children }) => <ol className="mt-4 list-decimal space-y-1 pl-6">{children}</ol>,
  table: ({ children }) => (
    <div className="mt-6 overflow-x-auto" tabIndex={0}>
      <table className="w-full text-left text-sm tabular-nums lg:text-base">{children}</table>
    </div>
  ),
  th: ({ children, style }) => (
    <th className="py-2 pr-4 align-bottom text-sm font-semibold text-soft" style={style}>
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td className="border-t border-rule py-2 pr-4" style={style}>
      {children}
    </td>
  ),
  pre: ({ children }) => (
    <pre className="mt-6 overflow-x-auto rounded-lg bg-stub p-4 text-sm" tabIndex={0}>
      {children}
    </pre>
  ),
};

export function ArticleBody({ markdown }: { markdown: string }) {
  return (
    <div className="max-w-[65ch] [&>:first-child]:mt-0">
      <Markdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
        {markdown}
      </Markdown>
    </div>
  );
}
