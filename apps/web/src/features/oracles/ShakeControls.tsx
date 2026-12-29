import { useTranslations } from "next-intl";
import type { useShakenGame } from "./useShakenGame";

interface ShakeControlsProps {
  kind: "dice" | "siam_si";
  game: ReturnType<typeof useShakenGame>;
  /** There is a result, so the next tap starts over. */
  isOver: boolean;
}

/** Tells the visitor to shake the phone, and has a button for everyone who cannot. */
export function ShakeControls({ kind, game: { armed, busy, start }, isOver }: ShakeControlsProps) {
  const t = useTranslations("play");
  const label = isOver ? t("again") : t(`${kind}.ask`);
  return (
    <>
      <p role="status" className="font-display text-2xl empty:hidden">
        {armed && (
          <>
            {t(`${kind}.shake`)}
            <span className="mt-1 block font-sans text-base text-soft">{t(`${kind}.hint`)}</span>
          </>
        )}
      </p>
      <button
        type="button"
        onClick={start}
        disabled={busy}
        className={`${armed ? "button-quiet" : "button-primary"} max-lg:w-full`}
      >
        {armed ? t(`${kind}.without`) : label}
      </button>
    </>
  );
}
