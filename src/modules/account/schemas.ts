import { z } from "zod";

export const deleteAccountSchema = z.strictObject({
  password: z.string("Bitte das Passwort eingeben.").min(1, "Bitte das Passwort eingeben.").max(72),
});
