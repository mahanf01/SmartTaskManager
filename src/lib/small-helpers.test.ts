// Kleine Hilfsfunktionen: Beschriftungen, Datum im Browser, Einwilligung für die AI, Konfiguration.

import { afterEach, describe, expect, it, vi } from "vitest";
import { getAiConsent, getServerAiConsent, setAiConsent, subscribeAiConsent } from "./ai-consent";
import { supabaseConfig, supabaseSecretKey } from "./env";
import { days, formatNumber } from "./labels";
import { formatDate, localToday } from "./local-date";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("labels", () => {
  it("formatiert Zahlen mit Komma und höchstens einer Nachkommastelle", () => {
    expect([1.5, 2, 0.35, -1.5, 3.04].map(formatNumber)).toEqual(["1,5", "2", "0,4", "-1,5", "3"]);
  });

  it("schreibt Tag oder Tagen", () => {
    expect([1, -1, 2, 0.5].map(days)).toEqual(["1 Tag", "-1 Tag", "2 Tagen", "0,5 Tagen"]);
  });
});

describe("local-date", () => {
  it("nimmt das lokale Datum, nicht das UTC-Datum (ADR-003)", () => {
    vi.stubEnv("TZ", "Europe/Vienna");
    vi.useFakeTimers();
    // 23:30 UTC am 22.11. ist in Wien schon der 23.11.
    vi.setSystemTime(new Date("2026-11-22T23:30:00Z"));
    expect(localToday()).toBe("2026-11-23");
  });

  it("formatiert für die Anzeige", () => {
    expect(formatDate("2026-11-03")).toBe("03.11.2026");
  });
});

describe("ai-consent", () => {
  function fakeWindow() {
    const store = new Map<string, string>();
    const target = new EventTarget();
    vi.stubGlobal("window", {
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      dispatchEvent: target.dispatchEvent.bind(target),
    });
    return { store, target };
  }

  it("ist ohne Eintrag „unset“ und ignoriert fremde Werte", () => {
    const { store } = fakeWindow();
    expect(getAiConsent()).toBe("unset");
    store.set("smarttaskmanager.aiSuggestions", "vielleicht");
    expect(getAiConsent()).toBe("unset");
    expect(getServerAiConsent()).toBe("unknown");
  });

  it("speichert die Wahl und benachrichtigt, bis abgemeldet wird", () => {
    const { target } = fakeWindow();
    const listener = vi.fn();
    const unsubscribe = subscribeAiConsent(listener);
    setAiConsent("on");
    expect(getAiConsent()).toBe("on");
    target.dispatchEvent(new Event("storage")); // Änderung in einem anderen Tab
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    setAiConsent("off");
    expect(getAiConsent()).toBe("off");
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe("env", () => {
  it("liest URL und Keys", () => {
    vi.stubEnv("SUPABASE_URL", "https://abc.supabase.co");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "pub");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sec");
    expect(supabaseConfig()).toEqual({ SUPABASE_URL: "https://abc.supabase.co", SUPABASE_PUBLISHABLE_KEY: "pub" });
    expect(supabaseSecretKey()).toBe("sec");
  });

  it("nennt fehlende oder ungültige Variablen beim Namen, aber nie ihren Wert", () => {
    vi.stubEnv("SUPABASE_URL", "keine-url");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(() => supabaseConfig()).toThrow(/SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY/);
    expect(() => supabaseConfig()).not.toThrow(/keine-url/);
    expect(() => supabaseSecretKey()).toThrow(/SUPABASE_SECRET_KEY/);
  });
});
