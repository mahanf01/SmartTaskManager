// Beispielaufgaben mit Bewertung, gegen die das Modell neue Titel vergleicht (k-nächste Nachbarn).
// Die Liste ist bewusst gemischt: Studium, Arbeit, Haushalt, Behörden, Gesundheit, Freizeit.
// Neue Beispiele bitte nach diesen Regeln bewerten, damit sie sich nicht widersprechen:
//
// Wichtigkeit (nur die Sache, nie der Termin – den deckt die Dringlichkeit ab, Kapitel 7.2):
//   9–10  ernste Folgen für Studium, Job, Gesundheit oder Geld (Prüfung, Medikamente, Mahnung, Miete)
//   7–8   wichtig, spürbare Folgen (Behörden, Bewerbung, Arzttermin, Abgaben)
//   5–6   nützlich oder sozial (Einkauf, Geschenke, Familie anrufen)
//   3–4   Routine im Haushalt, Sport, kleine Reparaturen
//   1–2   Freizeit und Komfort
// Aufwand: realistische Arbeitszeit insgesamt, nicht die Zeit bis zur Frist.
// Zeitempfindlichkeit:
//   hoch     wird mit jedem Tag schlechter oder verfällt (Haushalt, Lebensmittel, Tiere, Mahnungen)
//   niedrig  langes Projekt oder egal wann, solange vor der Frist (Lernen, Abschlussarbeit, Ausmisten)
//   normal   einmalige Erledigung
//
// Die Testaufgaben in scripts/evaluate-suggestions.mts dürfen hier nicht (auch nicht leicht
// umformuliert) auftauchen, sonst misst die Auswertung nichts mehr.
//
// Mehr Beispiele sind nicht automatisch besser: Ein Versuch mit 124 Beispielen war in der
// Auswertung schlechter als diese 51 (ai-usage.md, Phase 3b, Abschnitt 5). Neue Beispiele
// daher nur zusammen mit einer Messung aufnehmen.

import type { Effort, TimeSensitivity } from "@/modules/prioritization/prioritize";

export interface LabeledExample {
  text: string;
  importance: number;
  effort: Effort;
  timeSensitivity: TimeSensitivity;
}

export const EXAMPLES: readonly LabeledExample[] = [
  // Studium
  { text: "Für die Prüfung lernen", importance: 9, effort: "multi_day", timeSensitivity: "low" },
  { text: "Bachelorarbeit schreiben", importance: 10, effort: "multi_week", timeSensitivity: "low" },
  { text: "Übungsblatt abgeben", importance: 7, effort: "half_day", timeSensitivity: "normal" },
  { text: "Präsentation für das Seminar vorbereiten", importance: 8, effort: "day", timeSensitivity: "low" },
  { text: "Vorlesung nachholen", importance: 6, effort: "half_day", timeSensitivity: "normal" },
  { text: "Für die Lehrveranstaltung anmelden", importance: 8, effort: "small", timeSensitivity: "normal" },
  { text: "Studienbeitrag einzahlen", importance: 9, effort: "small", timeSensitivity: "normal" },
  { text: "Gruppenprojekt Code reviewen", importance: 7, effort: "half_day", timeSensitivity: "normal" },
  { text: "Hausarbeit schreiben", importance: 8, effort: "multi_week", timeSensitivity: "low" },

  // Arbeit
  { text: "E-Mail an den Chef beantworten", importance: 7, effort: "small", timeSensitivity: "normal" },
  { text: "Bericht für das Projekt fertigstellen", importance: 8, effort: "day", timeSensitivity: "normal" },
  { text: "Bewerbung schreiben", importance: 8, effort: "half_day", timeSensitivity: "normal" },
  { text: "Stundenliste abgeben", importance: 6, effort: "small", timeSensitivity: "normal" },
  { text: "Meeting vorbereiten", importance: 6, effort: "small", timeSensitivity: "normal" },

  // Geld und Behörden
  { text: "Steuererklärung machen", importance: 8, effort: "day", timeSensitivity: "low" },
  { text: "Rechnung bezahlen", importance: 8, effort: "small", timeSensitivity: "normal" },
  { text: "Mahnung bezahlen", importance: 9, effort: "small", timeSensitivity: "high" },
  { text: "Miete überweisen", importance: 9, effort: "small", timeSensitivity: "normal" },
  { text: "Reisepass verlängern", importance: 7, effort: "half_day", timeSensitivity: "low" },
  { text: "Versicherung kündigen", importance: 6, effort: "small", timeSensitivity: "normal" },
  { text: "Handyvertrag wechseln", importance: 4, effort: "small", timeSensitivity: "low" },
  { text: "Wohnsitz ummelden", importance: 7, effort: "half_day", timeSensitivity: "normal" },
  { text: "Auto zum Service bringen", importance: 6, effort: "half_day", timeSensitivity: "low" },

  // Gesundheit
  { text: "Medikamente aus der Apotheke holen", importance: 9, effort: "small", timeSensitivity: "high" },
  { text: "Arzttermin vereinbaren", importance: 8, effort: "small", timeSensitivity: "normal" },
  { text: "Zum Zahnarzt gehen", importance: 7, effort: "small", timeSensitivity: "normal" },
  { text: "Ins Fitnessstudio gehen", importance: 4, effort: "small", timeSensitivity: "normal" },

  // Haushalt: verschlechtert sich mit jedem Tag
  { text: "Küche putzen", importance: 4, effort: "small", timeSensitivity: "high" },
  { text: "Geschirr abwaschen", importance: 4, effort: "small", timeSensitivity: "high" },
  { text: "Müll rausbringen", importance: 4, effort: "small", timeSensitivity: "high" },
  { text: "Pflanzen gießen", importance: 3, effort: "small", timeSensitivity: "high" },
  { text: "Wäsche waschen", importance: 5, effort: "half_day", timeSensitivity: "high" },
  { text: "Lebensmittel einkaufen", importance: 6, effort: "small", timeSensitivity: "high" },
  { text: "Katzenklo sauber machen", importance: 5, effort: "small", timeSensitivity: "high" },
  { text: "Kühlschrank ausräumen", importance: 3, effort: "small", timeSensitivity: "high" },
  { text: "Bad putzen", importance: 4, effort: "small", timeSensitivity: "high" },

  // Haushalt: kann warten
  { text: "Keller aufräumen", importance: 3, effort: "day", timeSensitivity: "low" },
  { text: "Kleiderschrank ausmisten", importance: 2, effort: "half_day", timeSensitivity: "low" },
  { text: "Lampe im Flur reparieren", importance: 4, effort: "small", timeSensitivity: "low" },
  { text: "Umzug planen", importance: 8, effort: "multi_week", timeSensitivity: "low" },
  { text: "Fenster putzen", importance: 2, effort: "half_day", timeSensitivity: "low" },

  // Soziales
  { text: "Geburtstagsgeschenk für Mama kaufen", importance: 7, effort: "small", timeSensitivity: "normal" },
  { text: "Oma anrufen", importance: 6, effort: "small", timeSensitivity: "normal" },
  { text: "Freunden auf die Nachricht antworten", importance: 4, effort: "small", timeSensitivity: "normal" },
  { text: "Hochzeitsrede schreiben", importance: 8, effort: "day", timeSensitivity: "low" },

  // Freizeit
  { text: "Buch lesen", importance: 3, effort: "multi_day", timeSensitivity: "low" },
  { text: "Serie weiterschauen", importance: 1, effort: "half_day", timeSensitivity: "low" },
  { text: "Fotos sortieren", importance: 2, effort: "day", timeSensitivity: "low" },
  { text: "Urlaub planen", importance: 5, effort: "half_day", timeSensitivity: "low" },
  { text: "Spanisch lernen", importance: 4, effort: "multi_week", timeSensitivity: "low" },
  { text: "Konzertkarten kaufen", importance: 5, effort: "small", timeSensitivity: "high" },
];
