"use client";

import { useEffect, useId, useRef } from "react";

interface ChoiceProps<T extends string> {
  legend: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Radio buttons as a strip that a thumb can swipe. On wider screens the strip wraps. */
export function Choice<T extends string>({ legend, value, options, onChange }: ChoiceProps<T>) {
  const name = useId();
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Only the strip may move here, never the page, so `scrollIntoView` is no option.
    const box = strip.current;
    const chosen = box?.querySelector<HTMLElement>("label:has(:checked)");
    if (!box || !chosen) return;
    const left = chosen.offsetLeft - (box.clientWidth - chosen.offsetWidth) / 2;
    box.scrollTo({ left, behavior: "smooth" });
  }, [value]);

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm text-soft">{legend}</legend>
      <div ref={strip} className="strip">
        {options.map((option) => (
          <label
            key={option.value}
            className="chip has-checked:border-day has-checked:bg-day has-checked:text-on-day has-focus-visible:outline-3 has-focus-visible:-outline-offset-5 has-focus-visible:outline-day has-checked:has-focus-visible:outline-on-day"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
