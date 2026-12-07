import { z } from "zod";

const email = z.email("Bitte eine gültige E-Mail-Adresse eingeben.").trim().max(254);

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
