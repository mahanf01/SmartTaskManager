// Datumsfunktionen für Kalenderdaten im Format YYYY-MM-DD (ohne Uhrzeit).
// Gerechnet wird in UTC, damit Sommer-/Winterzeit keinen Tag verschiebt (ADR-003).

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUtcMidnight(date: string): number {
  const match = DATE_PATTERN.exec(date);
  if (!match) {
    throw new Error(`Ungültiges Datum: ${date}`);
  }
  const [, year, month, day] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
}

/** Prüft Format und Kalender, z. B. ist 2026-02-30 ungültig. */
export function isValidDate(date: string): boolean {
  if (!DATE_PATTERN.test(date)) {
    return false;
  }
  return new Date(toUtcMidnight(date)).toISOString().slice(0, 10) === date;
}

/** Kalendertage von `from` bis `to`; negativ, wenn `to` vor `from` liegt. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMidnight(to) - toUtcMidnight(from)) / MS_PER_DAY);
}

/** Datum plus `days` Kalendertage. */
export function addDays(date: string, days: number): string {
  return new Date(toUtcMidnight(date) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Wochentag: 0 = Sonntag, 1 = Montag, …, 6 = Samstag. */
export function weekdayOf(date: string): number {
  return new Date(toUtcMidnight(date)).getUTCDay();
}

/** Baut YYYY-MM-DD aus Zahlen; null, wenn es den Tag nicht gibt (z. B. 30.02.). */
export function makeDate(year: number, month: number, day: number): string | null {
  const date = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return isValidDate(date) ? date : null;
}
