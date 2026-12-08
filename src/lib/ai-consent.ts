// Ob der Nutzer die AI-Vorschläge eingeschaltet hat (ADR-006). Gespeichert im Browser,
// weil auch das Modell pro Browser geladen und gecacht wird.

export type AiConsent = "on" | "off" | "unset";

const KEY = "smarttaskmanager.aiSuggestions";
const EVENT = "smarttaskmanager:ai-consent";

export function getAiConsent(): AiConsent {
  const value = window.localStorage.getItem(KEY);
  return value === "on" || value === "off" ? value : "unset";
}

/** Auf dem Server unbekannt: kein Popup und kein Laden, bis der Browser übernimmt. */
export const getServerAiConsent = (): AiConsent | "unknown" => "unknown";

export function setAiConsent(value: "on" | "off") {
  window.localStorage.setItem(KEY, value);
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeAiConsent(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener); // andere Tabs
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}
