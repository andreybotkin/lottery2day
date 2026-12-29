import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { Slots } from "./Slots";

interface DigitInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Places that belong together. Without names they are one plain number. */
  groups: readonly { name?: string; length: number }[];
  /** Digits come in from this side. */
  from: "left" | "right";
  isWrong?: boolean;
  /** What the digits mean so far, or what is wrong with them. */
  note?: ReactNode;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const THAI_ZERO = "๐".charCodeAt(0);

const digitsOf = (typed: string) =>
  typed.replace(/[๐-๙]/g, (it) => String(it.charCodeAt(0) - THAI_ZERO)).replace(/\D/g, "");

/**
 * Digits on a ticket with large keys below. Behind the ticket lies a real input, so that a keyboard,
 * the clipboard and a screen reader work as everywhere. It keeps the phone's own keyboard away.
 */
export function DigitInput(props: DigitInputProps) {
  const { label, value, onChange, groups, from, isWrong = false, note } = props;
  const t = useTranslations("play.keys");
  const id = useId();
  const total = groups.reduce((sum, { length }) => sum + length, 0);
  const isFull = value.length === total;
  const shown = from === "left" ? value.padEnd(total) : value.padStart(total);
  const next = isFull ? -1 : from === "left" ? value.length : total - 1 - value.length;
  const startOf = (index: number) =>
    groups.slice(0, index).reduce((sum, { length }) => sum + length, 0);
  const digitKey = (digit: string) => (
    <button
      key={digit}
      type="button"
      className="keypad-key"
      disabled={isFull}
      onClick={() => onChange(value + digit)}
    >
      {digit}
    </button>
  );
  return (
    <div className="max-w-md">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <div className="relative mt-3 flex gap-3 rounded-xl outline-offset-4 outline-day focus-within:outline-3 sm:gap-4">
        {groups.map(({ name, length }, index) => {
          const start = startOf(index);
          return (
            <span key={index} className="block" style={{ flex: length }}>
              <Slots digits={shown.slice(start, start + length)} next={next - start} />
              {name && (
                <span aria-hidden className="mt-1 block text-center text-sm text-soft">
                  {name}
                </span>
              )}
            </span>
          );
        })}
        <input
          id={id}
          type="text"
          inputMode="none"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(digitsOf(event.target.value).slice(0, total))}
          // New digits always come last, wherever the slots are touched.
          onSelect={({ currentTarget: it }) => {
            const isCaret = it.selectionStart === it.selectionEnd;
            if (isCaret && it.selectionEnd !== it.value.length) {
              it.setSelectionRange(it.value.length, it.value.length);
            }
          }}
          aria-invalid={isWrong}
          aria-describedby={`${id}-note`}
          className="absolute inset-0 w-full cursor-text opacity-0"
        />
      </div>
      <p
        id={`${id}-note`}
        role="status"
        className={`mt-3 min-h-7 ${isWrong ? "font-semibold text-day" : "text-soft"}`}
      >
        {note}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {KEYS.map(digitKey)}
        <button
          type="button"
          className="keypad-key keypad-word"
          disabled={!value}
          onClick={() => onChange("")}
        >
          {t("clear")}
        </button>
        {digitKey("0")}
        <button
          type="button"
          className="keypad-key"
          disabled={!value}
          aria-label={t("erase")}
          onClick={() => onChange(value.slice(0, -1))}
        >
          <svg viewBox="0 0 28 20" aria-hidden className="h-5 fill-none stroke-current stroke-2">
            <path d="M9 2h15a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9l-7-8zM13 7l6 6m0-6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  );
}
