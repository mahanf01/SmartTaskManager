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
    suggestions/             Frist aus dem Titel, AI-Vorschläge im Browser (Erweiterung, Kapitel 9)
    account/                 Konto löschen (einzige Stelle mit Secret Key)
  proxy.ts                   Token-Erneuerung und Weiterleitung für Seiten
supabase/migrations/         SQL-Migrationen (Tabelle tasks mit RLS, Erweiterung)
supabase/config.jsonc        Einstellungen der lokalen Datenbank (Docker)
supabase/seed.sql            Demo-Konto mit Beispielaufgaben, nur lokal
scripts/                     Auswertung der AI-Vorschläge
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
| Playwright für Ende-zu-Ende-Tests (optional) | noch nicht | In Phase 4 kamen stattdessen Integrationstests für API und Datenbank dazu ([testing.md](testing.md)); E2E-Tests sind dort als offener Punkt notiert. |

## 6. Abhängigkeiten

Bewusst wenige Pakete. Alle Versionen sind in `package.json` exakt festgelegt und in `package-lock.json` gesperrt. Bei der Installation wurden nur Versionen gewählt, die mindestens zwei Wochen alt waren (Schutz vor frisch kompromittierten Paketen); `npm audit` meldet keine bekannten Schwachstellen.

| Paket | Zweck |
|---|---|
| `next`, `react`, `react-dom` | Framework (ADR-001) |
| `@supabase/supabase-js`, `@supabase/ssr` | Datenbank und Login, Session in Cookies (ADR-002) |
| `zod` | Eingabeprüfung |
| `@huggingface/transformers` | AI-Modell im Browser für Vorschläge (Erweiterung, ADR-005) |
| `tailwindcss` (dev) | Gestaltung |
| `vitest` (dev) | Unit- und Integrationstests |
| `@vitest/coverage-v8` (dev) | Testabdeckung (Phase 4) |
| `@testing-library/react`, `@testing-library/dom`, `happy-dom` (dev) | Komponententests (Phase 4) |
| `@electric-sql/pglite` (dev) | Postgres in Node für den Datenbank-Test (Phase 4) |
| `eslint`, `eslint-config-next`, `typescript` (dev) | Codequalität |
| `supabase` (dev) | Supabase-CLI: startet die Datenbank lokal in Docker |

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

Die systematischen Tests aus Phase 4 stehen in [testing.md](testing.md).

**Lokal:** `npm run db:start` startet Supabase mit der CLI in Docker. Migrationen und Demo-Daten (`supabase/seed.sql`) werden dabei automatisch eingespielt, die Einstellungen wie in der Cloud (keine E-Mail-Bestätigung, Passwort mindestens 8 Zeichen) stehen in `supabase/config.jsonc`. Dienste, die die App nicht braucht (Storage, Realtime, E-Mail, Edge Functions, Logs), sind ausgeschaltet. So läuft die App ohne Cloud-Konto (README, Setup).

**Deployment:** <https://smarttaskmanager-amber.vercel.app>, Vercel Hobby, Region `fra1`. Die drei Umgebungsvariablen sind in Vercel hinterlegt, der Secret Key als „sensitive“ (im Dashboard nicht mehr lesbar).

## 8. Bekannte Einschränkungen

- **Rate-Limit beim Login (R8):** Alle Login-Anfragen kommen vom eigenen Server, die Limits von Supabase gelten daher für alle Nutzer gemeinsam. Für das MVP mit Testkonten akzeptiert.
- **Auth-Protokolle (R11):** Beim Löschen eines Kontos bleiben Protokolleinträge bei Supabase bestehen (requirements.md #17).
- **Kein Passwort zurücksetzen:** F10 ist nicht Teil des MVP. Ein vergessenes Passwort lässt sich nur durch Löschen des Kontos im Supabase-Dashboard lösen.
- **Bestätigungsdialoge** nutzen `window.confirm()`. Einfach und barrierearm, aber nicht gestaltbar.

## 9. Erweiterung nach dem MVP: smarte Priorisierung

Umgesetzt im Anschluss an Phase 3 auf dem Branch `smart-priority` (US13–US16, requirements.md Kapitel 7.2, ADR-005).

### Was neu ist

| Teil | Umsetzung |
|---|---|
| Aufwand, Fortschritt, Zeitempfindlichkeit | drei neue Spalten (zweite Migration), Felder in API und Formular |
| Dringlichkeit mit Puffer | `urgencyOf()` in `prioritization`: Puffer = Tage bis zur Frist − Restaufwand, Kurve je Zeitempfindlichkeit. Rechnet mit ganzen Zahlen (Hundertstel-Tage), damit .5 sicher aufgerundet wird. |
| Fortschritt | Schieberegler 0–100 % in Zehnerschritten; gespeichert beim Loslassen. Nur sichtbar bei Aufwand ab „halber Tag“, weil er sonst nichts ändert. |
| Frist aus dem Titel | `parseDueDate()`: Regeln für heute/morgen/übermorgen, Wochentage (auch „Montag morgen“, „nächste Woche Freitag“, seit Phase 4), `31.12.`, `in 3 Tagen/Wochen/Monaten`, nächste Woche, Monats- und Jahresende. Entfernt die Angabe samt „bis“ aus dem Titel. |
| AI-Vorschlag | `suggestions/model.ts`: Embedding-Modell im Browser, Vorschlag aus den 5 ähnlichsten Beispielaufgaben (`neighbors.ts`) |
| Begründung | `explain()`: z. B. „Frist in 5 Tagen, noch 1,5 Tage Arbeit: 3,5 Tage Puffer · Wichtigkeit 8“ |

### Ablauf der Vorschläge

1. **Zustimmung (ADR-006):** Beim ersten Besuch fragt ein Dialog, ob die AI-Vorschläge aktiviert werden. Die Wahl liegt im `localStorage` des Browsers (`lib/ai-consent.ts`), der Schalter `AiSwitch` ändert sie.
2. **Laden im Hintergrund:** Bei „an“ lädt ein Web Worker (`suggestions/worker.ts`) Modell und Laufzeit (zusammen ca. 150 MB beim ersten Mal, danach aus dem Browser-Cache in wenigen Sekunden) und wandelt die rund 50 Beispielaufgaben in Vektoren um. Die Oberfläche spricht nur über `suggestions/model.ts` mit dem Worker.
3. **Frist beim Tippen:** Der Code sucht bei jeder Eingabe im Titel nach einer Frist und setzt sie ins Datumsfeld. Aus dem Titel entfernt wird die Angabe erst beim Anlegen, damit kein Text unter dem Cursor verschwindet.
4. **Vorschlag nach einer Tipp-Pause (500 ms):** Der Worker wandelt den Titel in einen Vektor um und vergleicht ihn mit eigenen erledigten Aufgaben und den allgemeinen Beispielen. Die fünf ähnlichsten bestimmen Wichtigkeit (gewichteter Mittelwert), Aufwand und Zeitempfindlichkeit (gewichtete Mehrheit). Gewicht = Ähnlichkeit hoch 4.
5. Ist kein Beispiel ähnlich genug (Ähnlichkeit unter 0,35), bleibt das Formular unverändert. Vorgeschlagene Felder sind mit ✨ markiert; selbst geänderte Felder überschreibt die AI nicht mehr.

### Entscheidungen

- **Fristen per Regeln, nicht per AI:** Kleine Modelle verrechnen sich bei Daten („bis Freitag“ an einem Montag = 4 Tage). Regeln sind sofort da, offline und mit 9 Testgruppen abgesichert.
- **Embedding-Modell statt generativem Modell:** gleiche Eingabe ergibt immer denselben Vorschlag, 118 MB statt ca. 500 MB, läuft ohne WebGPU auch in Firefox (WebAssembly). Begründung und Alternativen: ADR-005.
- **Wichtigkeit ohne Termin:** Die Beispiele bewerten nur die Sache. Die Zeit fließt allein über die Dringlichkeit ein, sonst würde sie doppelt zählen (requirements.md #20).
- **Nur Vorschlag, keine Entscheidung:** Das Modell füllt Felder vor, sortiert wird mit der festen Formel. Die Reihenfolge bleibt nachvollziehbar und testbar.
- **Herkunft der Dateien:** Das Modell (ca. 118 MB) kommt vom Hugging-Face-CDN, die Laufzeit ONNX Runtime (WebAssembly, ca. 25 MB) lädt Transformers.js von jsDelivr. Beide Anfragen holen nur Dateien; Aufgabentitel werden nicht übertragen. Selbst ausliefern wäre möglich, hätte aber den Build um ca. 25 MB vergrößert, ohne Datenschutzgewinn.

### Qualität der Vorschläge

`npm run evaluate:ai` vergleicht die Vorschläge mit einer Soll-Bewertung (von der AI vorgeschlagen, vom Team zu prüfen) an 28 Aufgaben, die nicht in den Beispielen stehen:

| Messgröße | Ergebnis |
|---|---|
| Wichtigkeit: mittlere Abweichung | 0,93 Punkte |
| Wichtigkeit höchstens ±1 daneben | 79 % |
| Aufwand richtig | 75 % |
| Zeitempfindlichkeit richtig | 79 % |

Die Einstellungen (5 Nachbarn, Gewicht hoch 4, Modell) wurden an genau diesen 28 Aufgaben ausgewählt; die Werte sind daher eher optimistisch. Typische Fehler und der Vergleich der Varianten stehen in [ai-usage.md](ai-usage.md#phase-3b--erweiterung-smarte-priorisierung).

### Eigene erledigte Aufgaben als Beispiele (US17)

- Beim ersten Vorschlag im Formular lädt die App die erledigten Aufgaben (`/api/tasks?status=done`). Als Beispiel zählen nur Aufgaben mit eingetragenem Aufwand, bei gleichem Titel die zuletzt erledigte, höchstens 200 (`lib/personal-examples.ts`).
- Eine eigene Aufgabe hat Vorrang, wenn ihre Ähnlichkeit mindestens **0,75** beträgt. Gemessen: Wiederholungen derselben Aufgabe liegen bei 0,76–0,91 („Übungsblatt Mathe 4/5“ 0,91, „Küche putzen/sauber machen“ 0,87), die thematischen Fehlgriffe aus dem Beispiel-Versuch darunter („Stromrechnung überweisen/Elektrogeräte entsorgen“ 0,66). Darunter gelten die allgemeinen Beispiele, eigene Aufgaben können also nichts verschlechtern.
- Die Vektoren eigener Aufgaben werden im Browser zwischengespeichert, solange die Seite offen ist, und nirgends gespeichert.
- **Auswertung auf der Konto-Seite:** Für jede eigene Aufgabe wird der Vorschlag ohne sie selbst berechnet (leave-one-out) und mit ihren Werten verglichen, einmal nur mit den allgemeinen Beispielen und einmal mit den eigenen.
- Bewusst kein Zusatzformular beim Abhaken (NF1): Wer einen Vorschlag korrigiert, hat damit schon bewertet.

### Geprüft

- 49 Unit-Tests (Priorisierung mit Aufwand, Fortschritt und Zeitempfindlichkeit, Fristerkennung, Nachbarsuche, Begründung, Eingabeprüfung), Lint, Typprüfung, Build.
- Gegen die echte Datenbank, lokal und auf Vercel: neue Felder anlegen und ändern, Fortschritt 50 % senkt die Dringlichkeit wie in Kapitel 7.2, ungültige Werte (Fortschritt 55 %, unbekannte Stufe) ergeben `400`, Stufe „mehrere Wochen“ nach der dritten Migration.
- Im Browser vom Team: „✨ Vorschlag“ (Laden des Modells, Frist aus dem Titel, Vorschläge), Fortschritt-Schieberegler, Begründung. Eigene Beispiele (Vorschlag aus erledigter Aufgabe, Gegenprobe mit unähnlicher Aufgabe) und die Auswertung auf der Konto-Seite ebenfalls im Browser getestet.
- Schalter und Live-Vorschläge (US18) automatisiert in Headless-Chrome gegen den lokalen Produktions-Build: Dialog beim ersten Besuch; „Ja“ lädt das Modell im Worker (26 s mit leerem Cache); Vorschläge beim Tippen für „Küche putzen bis Freitag“, „Bachelorarbeit schreiben“, „Rechnung bezahlen morgen“; von Hand gesetzte Wichtigkeit bleibt; Datumsangabe wird beim Anlegen aus dem Titel entfernt; „Nein“ lädt nichts, Frist wird trotzdem erkannt; nach Neuladen kein Dialog; Schalter fragt erneut; keine Fehler in der Konsole.

### Einschränkungen

- Erster Vorschlag braucht einmalig ca. 150 MB Download (Modell und Laufzeit); auf langsamen Geräten einige Sekunden Rechenzeit.
- Aufgaben, die keinem Beispiel ähneln, bekommen schwache Vorschläge (z. B. „Masterarbeit Kapitel 3“ → Wichtigkeit 5 statt 9). Einfach mehr Beispiele zu ergänzen hat im Versuch nicht geholfen (ai-usage.md, Phase 3b, Abschnitt 5).
- „Tage seit dem Anlegen“ (Zeitempfindlichkeit hoch ohne Frist) nutzt das UTC-Datum des Anlegens; kurz nach Mitternacht kann das einen Tag abweichen.

