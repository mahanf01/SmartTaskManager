"use client";

// Schalter für die AI-Vorschläge (US18, ADR-006): fragt beim ersten Besuch per Dialog,
// lädt das Modell nur nach Zustimmung und stellt Schalter und Modellstatus allen Seiten bereit.

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getAiConsent, getServerAiConsent, setAiConsent, subscribeAiConsent, type AiConsent } from "@/lib/ai-consent";
import {
  getModelStatus,
  getServerModelStatus,
  preload,
  subscribeModelStatus,
  type ModelStatus,
} from "@/modules/suggestions/model";

interface AiSuggestions {
  /** "unknown" nur während des Server-Renderings */
  consent: AiConsent | "unknown";
  model: ModelStatus;
  /** Einschalten mit Rückfrage; true, wenn der Nutzer zugestimmt hat */
  requestEnable: () => Promise<boolean>;
  disable: () => void;
}

const Context = createContext<AiSuggestions | null>(null);

export function useAiSuggestions(): AiSuggestions {
  const value = useContext(Context);
  if (!value) throw new Error("useAiSuggestions braucht AiSuggestionsProvider");
  return value;
}

export function AiSuggestionsProvider({ children }: { children: React.ReactNode }) {
  const consent = useSyncExternalStore(subscribeAiConsent, getAiConsent, getServerAiConsent);
  const model = useSyncExternalStore(subscribeModelStatus, getModelStatus, getServerModelStatus);
  const [asking, setAsking] = useState(false);
  const answer = useRef<((enabled: boolean) => void) | null>(null);

  // Eingeschaltet: Modell im Hintergrund laden (nach dem ersten Mal aus dem Browser-Cache)
  useEffect(() => {
    if (consent === "on") preload().catch((error) => console.error(error));
  }, [consent]);

  const requestEnable = useCallback(() => {
    if (getAiConsent() === "on") return Promise.resolve(true);
    setAsking(true);
    return new Promise<boolean>((resolve) => {
      answer.current = resolve;
    });
  }, []);

  const disable = useCallback(() => setAiConsent("off"), []);

  function decide(enabled: boolean) {
    setAiConsent(enabled ? "on" : "off");
    setAsking(false);
    answer.current?.(enabled);
    answer.current = null;
  }

  return (
    <Context.Provider value={{ consent, model, requestEnable, disable }}>
      {children}
      <AiConsentDialog open={asking || consent === "unset"} onDecide={decide} />
    </Context.Provider>
  );
}

function AiConsentDialog({ open, onDecide }: { open: boolean; onDecide: (enabled: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="ai-dialog-title"
      onCancel={(event) => {
        // Escape gilt als „Nein“
        event.preventDefault();
        onDecide(false);
      }}
      className="m-auto max-w-md rounded-lg p-6 shadow-xl backdrop:bg-slate-900/40"
    >
      <h2 id="ai-dialog-title" className="text-lg font-semibold">
        ✨ AI-Vorschläge aktivieren?
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Beim Eintippen einer Aufgabe schlägt die App Wichtigkeit, Aufwand und Zeitempfindlichkeit vor. Dafür lädt sie
        einmalig ein kleines AI-Modell (ca. 150 MB). Es läuft nur in deinem Browser, deine Aufgaben verlassen das Gerät
        nicht.
      </p>
      <p className="mt-2 text-sm text-slate-600">
        Fristen wie „bis Freitag“ erkennt die App auch ohne Modell. Du kannst das jederzeit im Formular oder unter
        „Konto“ ändern.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={() => onDecide(false)} className="btn-secondary">
          Nein
        </button>
        <button type="button" onClick={() => onDecide(true)} className="btn-primary">
          Ja, aktivieren
        </button>
      </div>
    </dialog>
  );
}

/** Schalter mit Statusanzeige, z. B. im Formular und auf der Konto-Seite. */
export function AiSwitch() {
  const { consent, model, requestEnable, disable } = useAiSuggestions();
  const on = consent === "on";
  const status = !on
    ? "aus"
    : model.state === "loading"
      ? `lädt … ${model.percent} %`
      : model.state === "ready"
        ? "bereit"
        : model.state === "error"
          ? "nicht verfügbar"
          : "an";

  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={() => (on ? disable() : void requestEnable())}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-indigo-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-700 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4"
      />
      <span className="font-medium">✨ AI-Vorschläge</span>
      <span className="text-slate-500">({status})</span>
    </label>
  );
}
