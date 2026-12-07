/**
 * Heutiges Datum in der Zeitzone des Browsers als YYYY-MM-DD (ADR-003).
 * Nicht toISOString() verwenden: das liefert das UTC-Datum und wäre zwischen
 * Mitternacht und 1 bzw. 2 Uhr einen Tag zu früh.
 */
export function localToday(): string {
  return new Date().toLocaleDateString("en-CA");
}

/** 2026-11-23 → 23.11.2026 */
export function formatDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}.${month}.${year}`;
}
