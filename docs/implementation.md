# Implementierung – SmartTaskManager

> Stand: 07.12.2026. Umsetzung der Architektur aus [architecture.md](architecture.md) (Variante A: modularer Monolith mit Next.js und Supabase). Setup und Start: [README.md](../README.md#setup-und-start).

## 1. Umfang

Umgesetzt sind alle Must-Anforderungen des MVP ([mvp.md](mvp.md)):

| Anforderung | Umsetzung |
|---|---|
| F1 Registrierung und Login (US1) | `/register`, `/login`; `POST /api/auth/register`, `/login`, `/logout` |
| F2 Aufgaben anlegen, bearbeiten, löschen (US2, US7) | Formular und Liste auf `/tasks`; `POST /api/tasks`, `PATCH` und `DELETE /api/tasks/{id}` |
| F3 Frist und Wichtigkeit (US3, US4) | Datumsfeld (leer = keine Frist), Auswahl 1–10 mit Standard 5 |
| F4 Automatische Sortierung, überfällig markiert (US5) | Modul `prioritization`; Liste lädt nach jeder Änderung neu |
| F5 Abhaken, Ansicht „Erledigt“, rückgängig (US6) | Checkbox auf `/tasks`, Seite `/tasks/done` |
| F9 Konto löschen mit Passwort (US11) | `/account`; `DELETE /api/account` |
| NF3 Passwörter gehasht | übernimmt Supabase Auth |
| NF5 EU, Datensparsamkeit, Löschung | Supabase in Frankfurt, keine Profiltabelle, `ON DELETE CASCADE` |

Nicht umgesetzt (Should/Could, laut [mvp.md](mvp.md) nach dem MVP): F6 Erinnerung, F8 Anpinnen, F10 Passwort zurücksetzen, F7 Kategorien.

## 2. Projektstruktur

```
src/
  app/                       Seiten und Route Handlers (Modul ui + API)
    (app)/                   Seiten nach dem Login, gemeinsamer Kopfbereich
      tasks/page.tsx         offene Liste (Client Component, ADR-003)
      tasks/done/page.tsx    Ansicht „Erledigt“
      account/page.tsx       Konto löschen
    login/, register/        Anmelden, Registrieren
    api/
      auth/register|login|logout/route.ts
      tasks/route.ts         GET (Liste), POST (anlegen)
      tasks/[id]/route.ts    PATCH, DELETE
      account/route.ts       DELETE
  components/                Formulare und Listeneinträge (Modul ui)
  lib/
    env.ts                   Umgebungsvariablen prüfen
    http.ts                  Fehlerformat, JSON-Pflicht, Cache-Header
    api-client.ts, use-tasks.ts, local-date.ts   Hilfen für den Browser
  modules/
    auth/                    Supabase-Clients, Session, Login/Registrierung
    tasks/                   Eingabeprüfung (Zod) und Datenzugriff
    prioritization/          Priorisierungsregel als reine Funktion, mit Tests
    account/                 Konto löschen (einzige Stelle mit Secret Key)
  proxy.ts                   Token-Erneuerung und Weiterleitung für Seiten
supabase/migrations/         SQL-Migration (Tabelle tasks mit RLS)
```

Die Module entsprechen der [Modulstruktur in architecture.md](architecture.md#modulstruktur). Nur `auth`, `tasks` und `account` sprechen mit Supabase. Die Route Handlers sind dünn: Sie prüfen die Session, validieren die Eingabe und rufen das Modul auf.

## 3. Ablauf einer Anfrage

Beispiel `GET /api/tasks?status=open&today=2026-12-07`:

1. `requireUser()` erstellt einen Supabase-Client mit den Cookies der Anfrage und prüft den Nutzer mit `getUser()`. Ohne gültige Session: `401`.
2. `listTasksQuerySchema` prüft die Parameter. Fehlt `today` oder ist es kein gültiges Datum: `400`.
3. `listOpenTasks()` liest die offenen Aufgaben. Die Abfrage filtert nach `user_id`, zusätzlich greift die RLS-Regel in der Datenbank.
4. `prioritize(tasks, today)` berechnet Dringlichkeit, Score und „überfällig“ und sortiert.
5. Antwort `200` mit `Cache-Control: private, no-store`. Unerwartete Fehler fängt `handleErrors()` ab: Details ins Server-Log, nach außen nur `500`.

## 4. Wichtige technische Entscheidungen

- **Priorisierung mit ganzen Zahlen:** Sortiert wird nach `6 × Wichtigkeit + 4 × Dringlichkeit`, angezeigt wird der Score mit einer Nachkommastelle (requirements.md Kapitel 7). Die Tests prüfen das Beispiel aus Kapitel 7, den Demo-Schritt 4 aus mvp.md, die Gleichstand-Regeln und die Zeitumstellung.
- **Datumsrechnung ohne Uhrzeit:** `daysBetween()` rechnet mit Mitternacht in UTC, damit Sommer- und Winterzeit keinen Tag verschieben. Den Tag liefert der Browser mit `toLocaleDateString('en-CA')` (ADR-003).
- **Zwei Schutzschichten:** Jede Datenbankabfrage filtert im Code nach `user_id` und wird zusätzlich durch RLS geschützt. Fremde oder nicht existierende Aufgaben ergeben `404`, ebenso IDs, die keine UUID sind.
- **Eingabeprüfung mit Zod:** Alle Schemas sind `strict`, unbekannte Felder ergeben `400`. Die Datenbank prüft dieselben Regeln noch einmal (`check`-Constraints).
- **CSRF-Schutz:** Session-Cookies mit `SameSite=Lax` und `HttpOnly`; Endpunkte mit Body verlangen `Content-Type: application/json`, sonst `415` (api.md).
- **Passwortprüfung beim Konto löschen:** mit einem eigenen Supabase-Client ohne Cookies, damit die Session des Nutzers nicht ersetzt wird. Die dabei entstehende zweite Session wird sofort beendet.
- **Konfiguration nur über Umgebungsvariablen:** `src/lib/env.ts` prüft beim ersten Zugriff, ob alle Werte vorhanden sind, und nennt fehlende Namen. Kein Wert hat das Präfix `NEXT_PUBLIC_`, damit nichts davon im JavaScript für den Browser landet.

## 5. Abweichungen von der Architektur

| Geplant (Phase 2) | Umgesetzt | Grund |
|---|---|---|
| „Middleware“ erneuert Token vor jeder Anfrage | Datei heißt `proxy.ts` und läuft nur vor Seiten, nicht vor `/api` | Next.js 16 hat Middleware in Proxy umbenannt. Die Route Handlers erneuern das Token selbst; so fragt jeder API-Aufruf den Auth-Server nur einmal statt zweimal (NF2). |
| Cookies mit `secure: true` | `secure` nur in Produktion | Sonst funktioniert das Login lokal über `http://localhost` nicht in allen Browsern. Auf Vercel läuft die App immer über HTTPS. |
| Schlüsselnamen „anon“ und „service_role“ | „Publishable Key“ und „Secret Key“ | Neue Supabase-Projekte verwenden diese Namen; die alten Schlüssel funktionieren genauso. |
| Playwright für Ende-zu-Ende-Tests (optional) | noch nicht | Tests werden in Phase 4 systematisch ergänzt. |

## 6. Abhängigkeiten

Bewusst wenige Pakete. Alle Versionen sind in `package.json` exakt festgelegt und in `package-lock.json` gesperrt. Bei der Installation wurden nur Versionen gewählt, die mindestens zwei Wochen alt waren (Schutz vor frisch kompromittierten Paketen); `npm audit` meldet keine bekannten Schwachstellen.

| Paket | Zweck |
|---|---|
| `next`, `react`, `react-dom` | Framework (ADR-001) |
| `@supabase/supabase-js`, `@supabase/ssr` | Datenbank und Login, Session in Cookies (ADR-002) |
| `zod` | Eingabeprüfung |
| `tailwindcss` (dev) | Gestaltung |
| `vitest` (dev) | Unit-Tests |
| `eslint`, `eslint-config-next`, `typescript` (dev) | Codequalität |

## 7. Prüfung und Deployment

**Automatisch:** `npm test` (18 Unit-Tests für Priorisierung und Eingabeprüfung), `npm run lint`, `npm run typecheck`, `npm run build`. Alle grün.

**Manuell gegen die echte Datenbank** (lokal und auf Vercel), mit zwei Testkonten:

| Geprüft | Ergebnis |
|---|---|
| Registrieren, gleiche E-Mail nochmal | `201`, dann `409` |
| Login mit falschem / richtigem Passwort, Logout | `401` / `200`, Logout `204`, danach `401` |
| Anlegen, Bearbeiten, Frist entfernen, Abhaken, Rückgängig, Löschen | wie in api.md; Scores nachgerechnet (8,4 / 7,6 überfällig / 3,4 / 1,0) |
| Leerer Titel, Wichtigkeit 11, leerer PATCH, fehlendes `today` | `400` mit Meldung pro Feld |
| Body ohne JSON-Content-Type | `415` |
| Zweites Konto liest, ändert, löscht Aufgaben des ersten | leere Liste bzw. `404` |
| Direkter Zugriff auf die Tabelle ohne Login | von der Datenbank abgelehnt |
| Konto löschen mit falschem / richtigem Passwort | `401` und weiter angemeldet / `204`, danach kein Login mehr möglich |
| Session-Cookie | `HttpOnly`, auf Vercel zusätzlich `Secure` |
| Oberfläche: Demo-Ablauf aus mvp.md im Browser | vom Team durchgeklickt, funktioniert |

Systematische Tests folgen in Phase 4.

**Deployment:** <https://smarttaskmanager-amber.vercel.app>, Vercel Hobby, Region `fra1`. Die drei Umgebungsvariablen sind in Vercel hinterlegt, der Secret Key als „sensitive“ (im Dashboard nicht mehr lesbar).

## 8. Bekannte Einschränkungen

- **Rate-Limit beim Login (R8):** Alle Login-Anfragen kommen vom eigenen Server, die Limits von Supabase gelten daher für alle Nutzer gemeinsam. Für das MVP mit Testkonten akzeptiert.
- **Auth-Protokolle (R11):** Beim Löschen eines Kontos bleiben Protokolleinträge bei Supabase bestehen (requirements.md #17).
- **Kein Passwort zurücksetzen:** F10 ist nicht Teil des MVP. Ein vergessenes Passwort lässt sich nur durch Löschen des Kontos im Supabase-Dashboard lösen.
- **Bestätigungsdialoge** nutzen `window.confirm()`. Einfach und barrierearm, aber nicht gestaltbar.
