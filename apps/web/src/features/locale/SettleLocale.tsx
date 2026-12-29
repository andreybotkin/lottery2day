import { routing } from "@/shared/i18n/routing";
import { CHOSEN_LOCALE, UNSETTLED } from "./choose";

const script = `if (location.hash === "${UNSETTLED}") {
  let chosen = null;
  try {
    chosen = localStorage.getItem("${CHOSEN_LOCALE}");
    // Kept on the device by earlier versions of the site.
    localStorage.removeItem("lottery2day.player");
    document.cookie = "NEXT_LOCALE=; Path=/; Max-Age=0";
  } catch {}
  const [, shown, ...path] = location.pathname.split("/");
  const locale = ${JSON.stringify(routing.locales)}.includes(chosen) ? chosen : shown;
  const target = ["", locale, ...path].join("/") + location.search;
  if (locale === shown) history.replaceState(history.state, "", target);
  else location.replace(target);
}`;

/**
 * The server chooses a language by the browser's settings. Only the browser knows whether the
 * visitor has picked another one, so this corrects the address before the page is painted.
 */
export function SettleLocale() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
