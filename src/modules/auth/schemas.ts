import { z } from "zod";

// Erst Leerzeichen entfernen, dann prüfen: In Zod läuft trim() erst nach der E-Mail-Prüfung,
// „ name@example.com “ (z. B. kopiert) wäre sonst ungültig (docs/testing.md, Review R1).
const email = z
  .string("Bitte eine gültige E-Mail-Adresse eingeben.")
  .trim()
  .pipe(z.email("Bitte eine gültige E-Mail-Adresse eingeben.").max(254));

/** Registrierung: Passwort mindestens 8 Zeichen (US1), höchstens 72 (Grenze von bcrypt). */
export const registerSchema = z.strictObject({
  email,
  password: z
    .string()
    .min(8, "Das Passwort muss mindestens 8 Zeichen lang sein.")
    .max(72, "Das Passwort darf höchstens 72 Zeichen lang sein."),
});

/** Login: keine Längenregel, damit die Antwort nichts über Passwortregeln verrät. */
export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, "Bitte das Passwort eingeben.").max(72),
});

export type Credentials = z.infer<typeof registerSchema>;
