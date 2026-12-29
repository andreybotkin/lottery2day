"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useState } from "react";
import type { Reading } from "@/shared/api/types";
import type messages from "../../../messages/en.json";
import { Rosette } from "@/shared/ui/Rosette";

export type CardSlug = keyof (typeof messages)["tarot"];

const TURN_EVERY_MS = 450;

/** Three cards that turn over one after another. Without a reading they lie face down. */
export function TarotCards({ steps }: { steps?: Reading["steps"] }) {
  const t = useTranslations();
  const [open, setOpen] = useState(0);

  useEffect(() => {
    if (!steps) return;
    const timers = steps.map((_, index) =>
      setTimeout(() => setOpen(index + 1), TURN_EVERY_MS * (index + 0.5)),
    );
    return () => timers.forEach(clearTimeout);
  }, [steps]);

  return (
    <ul className="mx-auto grid max-w-2xl grid-cols-3 gap-3 sm:gap-6">
      {[0, 1, 2].map((index) => {
        const step = steps?.[index];
        const card = step?.symbol as CardSlug | undefined;
        return (
          <li key={index} className="text-center">
            <div className="card" data-open={Boolean(step) && index < open}>
              <div className="card-inner">
                <div className="card-side grid place-items-center border-4 border-paper bg-day">
                  <Rosette className="w-4/5 [&_path]:stroke-on-day" petals={12} />
                </div>
                <div className="card-side card-front">
                  {card && (
                    <Image
                      src={`/tarot/${card}.webp`}
                      alt=""
                      fill
                      sizes="(min-width: 640px) 200px, 30vw"
                      className={step?.detail === "reversed" ? "rotate-180" : ""}
                    />
                  )}
                </div>
              </div>
            </div>
            {card && index < open && (
              <p className="mt-3 text-sm">
                <span className="block font-semibold">{t(`tarot.${card}`)}</span>
                {step?.detail === "reversed" && (
                  <span className="text-soft">{t("steps.reversed")}</span>
                )}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
