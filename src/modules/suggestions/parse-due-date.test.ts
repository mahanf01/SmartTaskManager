import { describe, expect, it } from "vitest";
import { parseDueDate } from "./parse-due-date";

// Montag, 07.12.2026
const TODAY = "2026-12-07";
const due = (text: string, today = TODAY) => parseDueDate(text, today).dueDate;

describe("parseDueDate", () => {
  it("erkennt heute, morgen und übermorgen", () => {
    expect(due("Wäsche heute")).toBe("2026-12-07");
    expect(due("Wäsche morgen")).toBe("2026-12-08");
    expect(due("Wäsche übermorgen")).toBe("2026-12-09");
  });

  it("erkennt Wochentage als nächstes Vorkommen, heute zählt nicht", () => {
    expect(due("Steuer bis Freitag")).toBe("2026-12-11");
    expect(due("Steuer bis nächsten Freitag")).toBe("2026-12-11");
    expect(due("Zahnarzt am Montag")).toBe("2026-12-14"); // heute ist Montag
    expect(due("Party Sonntag")).toBe("2026-12-13");
  });

  it("erkennt Datumsangaben mit und ohne Jahr", () => {
    expect(due("Abgabe 31.12.")).toBe("2026-12-31");
    expect(due("Abgabe bis 3.1.")).toBe("2027-01-03"); // schon vorbei → nächstes Jahr
    expect(due("Abgabe 15.03.2027")).toBe("2027-03-15");
    expect(due("Abgabe 15.03.27")).toBe("2027-03-15");
    expect(due("Abgabe 2027-02-01")).toBe("2027-02-01");
  });

  it("ignoriert Daten, die es nicht gibt", () => {
    expect(due("Abgabe 30.02.2027")).toBeNull();
    expect(due("Abgabe 2027-13-01")).toBeNull();
  });

  it("erkennt „in X Tagen/Wochen/Monaten“, auch mit Zahlwörtern", () => {
    expect(due("Buch zurückgeben in 3 Tagen")).toBe("2026-12-10");
    expect(due("Buch zurückgeben in zwei Wochen")).toBe("2026-12-21");
    expect(due("Vertrag kündigen in einem Monat")).toBe("2027-01-07");
    expect(due("x in 1 Monat", "2027-01-31")).toBe("2027-02-28");
  });

  it("erkennt nächste Woche, Monatsende und Jahresende", () => {
    expect(due("Bericht nächste Woche")).toBe("2026-12-14");
    expect(due("Miete bis Monatsende")).toBe("2026-12-31");
    expect(due("Miete Ende des Monats", "2027-02-10")).toBe("2027-02-28");
    expect(due("Fotos sortieren bis Jahresende")).toBe("2026-12-31");
  });

  it("entfernt die Angabe samt „bis“ aus dem Titel", () => {
    expect(parseDueDate("Steuererklärung bis Freitag", TODAY).title).toBe("Steuererklärung");
    expect(parseDueDate("Bis morgen: Folien fertig", TODAY).title).toBe("Folien fertig");
    expect(parseDueDate("Abgabe Übungsblatt spätestens 31.12.", TODAY).title).toBe("Abgabe Übungsblatt");
  });

  it("lässt Titel ohne Frist unverändert und erkennt keine Wortteile", () => {
    expect(parseDueDate("Küche putzen", TODAY)).toEqual({ title: "Küche putzen", dueDate: null });
    expect(due("Morgenroutine aufschreiben")).toBeNull();
    expect(due("Heutiges Protokoll")).toBeNull();
  });

  it("behält den Titel, wenn nur ein Datum eingegeben wurde", () => {
    expect(parseDueDate("morgen", TODAY)).toEqual({ title: "morgen", dueDate: "2026-12-08" });
  });
});

// Phase 4: Testfälle von der AI erzeugt (Äquivalenzklassen und Grenzwerte). Jede Erwartung ist am
// Kalender nachgerechnet. Die ersten beiden Tests haben Fehler im Code gefunden (docs/testing.md, R2 und R3).
describe("parseDueDate – Tageszeit und nächste Woche", () => {
  it("Wochentag mit Tageszeit meint den Wochentag, nicht morgen (R2)", () => {
    expect(parseDueDate("Arzt am Montag morgen", TODAY)).toEqual({ title: "Arzt", dueDate: "2026-12-14" });
    expect(parseDueDate("Freitagabend Party", TODAY)).toEqual({ title: "Party", dueDate: "2026-12-11" });
  });

  it("„nächste Woche Freitag“ meint den Freitag der nächsten Kalenderwoche (R3)", () => {
    expect(parseDueDate("nächste Woche Freitag Abgabe", TODAY)).toEqual({ title: "Abgabe", dueDate: "2026-12-18" });
    expect(parseDueDate("Abgabe Freitag nächste Woche", TODAY)).toEqual({ title: "Abgabe", dueDate: "2026-12-18" });
    expect(due("Meeting kommende Woche am Montag")).toBe("2026-12-14");
    // am Samstag: die nächste Woche beginnt übermorgen
    expect(due("nächste Woche Freitag", "2026-12-12")).toBe("2026-12-18");
    expect(due("nächste Woche Sonntag", "2026-12-12")).toBe("2026-12-20");
  });

  it("„morgen“ allein bleibt morgen", () => {
    expect(due("Folien morgen früh")).toBe("2026-12-08");
  });
});

describe("parseDueDate – Grenzfälle", () => {
  it("rechnet über Monats- und Jahresgrenzen", () => {
    expect(due("in 2 Wochen", "2026-12-28")).toBe("2027-01-11");
    expect(due("in einem Monat", "2027-03-31")).toBe("2027-04-30");
    expect(due("in zehn Tagen")).toBe("2026-12-17");
    expect(due("bis 31.12.", "2026-12-31")).toBe("2026-12-31"); // heute zählt bei Datumsangaben
  });

  it("findet den nächsten 29. Februar", () => {
    expect(due("Geburtstag 29.02.", "2027-03-01")).toBe("2028-02-29");
    expect(due("Ende des Monats", "2028-02-10")).toBe("2028-02-29");
  });

  it("ignoriert Groß- und Kleinschreibung, aber keine Wortteile", () => {
    expect(due("STEUER BIS FREITAG")).toBe("2026-12-11");
    expect(due("Montagsmeeting vorbereiten")).toBeNull();
    expect(due("Silvester Party")).toBe("2026-12-31");
  });
});
