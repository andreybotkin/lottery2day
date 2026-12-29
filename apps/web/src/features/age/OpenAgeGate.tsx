import { AGE_KEY, GATE_ID, OPEN_PAGES, VALID_FOR_MS } from "./gate";

const script = `{
  let stored = null;
  try {
    stored = localStorage.getItem("${AGE_KEY}");
  } catch {}
  const page = location.pathname.replace(/^\\/[^/]+/, "").replace(/\\/$/, "");
  const confirmed = stored !== null && Date.now() - Number(stored) < ${VALID_FOR_MS};
  if (!confirmed && !${JSON.stringify(OPEN_PAGES)}.includes(page)) {
    const gate = document.getElementById("${GATE_ID}");
    gate.showModal();
    gate.focus();
  }
}`;

/** Opens the age gate before the page is painted. It has to follow `AgeGate` in the document. */
export function OpenAgeGate() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
