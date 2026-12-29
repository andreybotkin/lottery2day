import { useTranslations } from "next-intl";
import { DREAM_BOOK, DREAMS } from "./domain/personal";

/** Every dream and its digits, to read without playing. */
export function DreamBook() {
  const t = useTranslations();
  return (
    <section className="mt-12">
      <h2 className="text-2xl lg:text-3xl">{t("play.dream.book")}</h2>
      <p className="mt-2 max-w-[65ch] text-soft">{t("play.dream.bookHelp")}</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-8 sm:grid-cols-3 lg:grid-cols-4">
        {DREAMS.map((dream) => (
          <div key={dream} className="flex justify-between gap-3 border-t border-rule py-2">
            <dt>{t(`dreams.${dream}`)}</dt>
            <dd className="numerals text-xl">{DREAM_BOOK[dream].join(" ")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
