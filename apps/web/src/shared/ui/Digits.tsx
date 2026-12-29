import type { CSSProperties } from "react";

/** A number whose digits roll in one after another whenever it changes. */
export function Digits({ value, className }: { value: string; className?: string }) {
  return (
    <span className={`inline-flex gap-[0.12em] numerals ${className ?? ""}`}>
      <span className="sr-only">{value}</span>
      {[...value].map((digit, index) => (
        <span
          key={`${index}-${value}`}
          aria-hidden
          className="roll inline-block"
          style={{ "--order": index } as CSSProperties}
        >
          {digit}
        </span>
      ))}
    </span>
  );
}
