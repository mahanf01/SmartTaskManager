// Erkennt Fristen im Aufgabentitel, z. B. „Steuer bis Freitag“ oder „Abgabe 31.12.“.
// Bewusst Regeln statt AI: Datumsrechnung muss stimmen und testbar sein (implementation.md).

import { addDays, daysBetween, makeDate, weekdayOf } from "@/modules/prioritization/dates";

export interface ParsedTitle {
  /** Titel ohne die erkannte Datumsangabe */
  title: string;
  /** erkannte Frist oder null */
  dueDate: string | null;
}

const WEEKDAYS = ["sonntag", "montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag"];
const NUMBER_WORDS: Record<string, number> = {
  ein: 1, eine: 1, einem: 1, einer: 1, zwei: 2, drei: 3, vier: 4, fünf: 5,
  sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
};

// Wortgrenzen, die auch Umlaute kennen (\b tut das nicht)
const START = "(?<![\\p{L}\\d])";
const END = "(?![\\p{L}\\d])";
// Typische Wörter vor einer Frist; werden mit entfernt
const PREFIX = "(?:(?:bis\\s+(?:spätestens|zum|zur|am)|bis|spätestens|am|zum|fällig)\\s+)?";

const WEEKDAY = `(${WEEKDAYS.join("|")})`;
// Tageszeit nach dem Wochentag gehört dazu: „Montag morgen“, „Freitagabend“
const DAYTIME = "(?:\\s*(?:morgen|früh|vormittag|mittag|nachmittag|abend))?";

type Rule = { pattern: RegExp; resolve: (match: RegExpExecArray, today: string) => string | null };

function rule(body: string, resolve: Rule["resolve"]): Rule {
  return { pattern: new RegExp(`${START}${PREFIX}${body}${END}`, "iu"), resolve };
}

function nextWeekday(today: string, weekday: number): string {
  // Heute zählt nicht: „bis Freitag“ an einem Freitag meint den nächsten Freitag
  const diff = (weekday - weekdayOf(today) + 7) % 7 || 7;
  return addDays(today, diff);
}

/** Wochentag in der nächsten Kalenderwoche (Montag bis Sonntag), z. B. „nächste Woche Freitag“. */
function weekdayNextWeek(today: string, weekday: number): string {
  const isoToday = weekdayOf(today) || 7; // Montag = 1, Sonntag = 7
  const isoTarget = weekday || 7;
  return addDays(today, 8 - isoToday + isoTarget - 1);
}

function addMonths(today: string, months: number): string | null {
  const [year, month, day] = today.split("-").map(Number);
  const total = month - 1 + months;
  const targetYear = year + Math.floor(total / 12);
  const targetMonth = (total % 12) + 1;
  // 31.01. + 1 Monat → letzter Tag im Februar
  for (let d = day; d >= 28; d--) {
    const date = makeDate(targetYear, targetMonth, d);
    if (date) return date;
  }
  return makeDate(targetYear, targetMonth, day);
}

function endOfMonth(today: string): string {
  const [year, month] = today.split("-").map(Number);
  return addDays(makeDate(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1)!, -1);
}

function toNumber(word: string): number {
  return /^\d+$/.test(word) ? Number(word) : NUMBER_WORDS[word.toLowerCase()];
}

// Reihenfolge zählt: zuerst eindeutige Datumsformate, dann Wörter
const RULES: Rule[] = [
  rule("(\\d{4})-(\\d{2})-(\\d{2})", (m) => makeDate(Number(m[1]), Number(m[2]), Number(m[3]))),
  rule("(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4}|\\d{2})?", (m, today) => {
    const day = Number(m[1]);
    const month = Number(m[2]);
    if (m[3]) {
      const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      return makeDate(year, month, day);
    }
    // Ohne Jahr: das nächste solche Datum ab heute
    const thisYear = Number(today.slice(0, 4));
    const date = makeDate(thisYear, month, day);
    if (date && daysBetween(today, date) >= 0) return date;
    return makeDate(thisYear + 1, month, day);
  }),
  // Wochentage vor „morgen“: „Montag morgen“ meint Montag, nicht morgen (docs/testing.md, Review R2).
  // Auch „nächste Woche Freitag“ meint den Freitag der nächsten Woche (Review R3).
  rule(`(?:nächste|kommende)\\s+woche\\s+(?:am\\s+)?${WEEKDAY}${DAYTIME}`, (m, today) =>
    weekdayNextWeek(today, WEEKDAYS.indexOf(m[1].toLowerCase())),
  ),
  rule(`${WEEKDAY}${DAYTIME}\\s+(?:nächste|kommende)\\s+woche`, (m, today) =>
    weekdayNextWeek(today, WEEKDAYS.indexOf(m[1].toLowerCase())),
  ),
  rule(`(?:nächste[nr]?\\s+|kommende[nr]?\\s+|diese[nr]?\\s+)?${WEEKDAY}${DAYTIME}`, (m, today) =>
    nextWeekday(today, WEEKDAYS.indexOf(m[1].toLowerCase())),
  ),
  rule("übermorgen", (_, today) => addDays(today, 2)),
  rule("morgen", (_, today) => addDays(today, 1)),
  rule("heute", (_, today) => today),
  rule(
    `in\\s+(\\d{1,3}|${Object.keys(NUMBER_WORDS).join("|")})\\s+(tag(?:en)?|woche(?:n)?|monat(?:en)?)`,
    (m, today) => {
      const n = toNumber(m[1]);
      const unit = m[2].toLowerCase();
      if (unit.startsWith("monat")) return addMonths(today, n);
      return addDays(today, unit.startsWith("woche") ? n * 7 : n);
    },
  ),
  rule("(?:nächste|kommende)\\s+woche", (_, today) => addDays(today, 7)),
  rule("(?:monatsende|ende\\s+des\\s+monats|ende\\s+diese[ns]\\s+monats)", (_, today) => endOfMonth(today)),
  rule("(?:jahresende|ende\\s+des\\s+jahres|silvester)", (_, today) => `${today.slice(0, 4)}-12-31`),
];

/** Sucht die erste erkennbare Frist im Titel. `today` im Format YYYY-MM-DD (ADR-003). */
export function parseDueDate(text: string, today: string): ParsedTitle {
  for (const { pattern, resolve } of RULES) {
    const match = pattern.exec(text);
    if (!match) continue;
    const dueDate = resolve(match, today);
    if (!dueDate) continue;

    const title = (text.slice(0, match.index) + " " + text.slice(match.index + match[0].length))
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, "")
      .trim();
    return { title: title || text.trim(), dueDate };
  }
  return { title: text.trim(), dueDate: null };
}
