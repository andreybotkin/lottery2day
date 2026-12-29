import { UNSETTLED } from "./choose";

const script = `if (location.hash === "${UNSETTLED}") {
  if (Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Bangkok") {
    location.replace(location.pathname.replace(/^\\/en/, "/th") + location.search);
  } else {
    history.replaceState(history.state, "", location.pathname + location.search);
  }
}`;

/**
 * Where the server could not see the visitor's address, the time zone of the browser tells whether
 * the visitor is in Thailand. Runs before the page is painted.
 */
export function SettleLocale() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
