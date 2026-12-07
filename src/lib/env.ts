// Liest die Konfiguration aus Umgebungsvariablen (.env.local, auf Vercel in den Projekteinstellungen).
// Kein Wert hat das Präfix NEXT_PUBLIC_: Der Browser spricht nie direkt mit Supabase,
// deshalb landet keiner dieser Werte im JavaScript für den Browser.

import { z } from "zod";

const publicConfigSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const adminConfigSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
});

function read<T>(schema: z.ZodType<T>): T {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const missing = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Fehlende oder ungültige Umgebungsvariablen: ${missing}. Siehe README, Abschnitt Setup.`);
  }
  return result.data;
}

/** URL und Publishable Key des Supabase-Projekts. */
export function supabaseConfig() {
  return read(publicConfigSchema);
}

/** Secret Key: umgeht alle Zugriffsregeln. Nur im Modul account verwenden (Risiko R6). */
export function supabaseSecretKey() {
  return read(adminConfigSchema).SUPABASE_SECRET_KEY;
}
