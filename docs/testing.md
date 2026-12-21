# Testen und Qualität – SmartTaskManager (Phase 4)

> Stand: 21.12.2026. Ziel von Phase 4: zeigen, dass der mit AI erzeugte Code nicht nur läuft, sondern auch Qualitätsanforderungen erfüllt.

## Kurz zusammengefasst

| | vorher (Ende Phase 3) | nachher (Phase 4) |
|---|---|---|
| Automatische Tests | 49 in 6 Dateien, nur Unit-Tests | **207 in 19 Dateien**: 143 Unit-Tests, 12 Komponententests, 52 Integrationstests |
| Testabdeckung (Anweisungen / Zweige) | 44,1 % / 39,3 % | **97,3 % / 95,6 %** |
| Mutationstest (16 absichtlich eingebaute Fehler) | – | **15 von 15 echten Fehlern erkannt** (1 Mutation ändert das Verhalten nicht) |
| Fehler im Code gefunden und behoben | – | **10** (R1–R4, R9–R14), je mit Test abgesichert |
| Automatische Prüfung bei jedem Push | nein | ja, GitHub Actions (`.github/workflows/tests.yml`) |

Befehle:

| Befehl | Zweck |
|---|---|
| `npm test` | alle Unit- und Integrationstests (ca. 3 Sekunden, keine Datenbank und kein Internet nötig) |
| `npm run test:coverage` | dasselbe mit Testabdeckung; Bericht im Terminal und als HTML in `coverage/index.html` |
| `npm run test:mutations` | Mutationstest: baut 16 typische Fehler ein und prüft, ob die Tests sie finden (Kapitel 4) |
| `npm run lint`, `npm run typecheck` | Linter und TypeScript-Prüfung |
| `npm run evaluate:ai` | Qualität der AI-Vorschläge messen (eigene Messung, siehe ai-usage.md, Phase 3b) |

---

## 1. Teststrategie

### Was ist wichtig?

Wir testen dort am gründlichsten, wo ein Fehler am meisten schadet:

1. **Fremde Daten:** Ein Nutzer darf nie Aufgaben eines anderen sehen oder ändern (Datenschutz, NF5). Deshalb zwei Schutzschichten (RLS in der Datenbank und Filter `user_id` im Code), und beide werden **einzeln** getestet.
2. **Reihenfolge der Aufgaben:** Die Priorisierung ist der Kern der App (US5). Sie ist eine reine Funktion und wird mit den Beispielen aus requirements.md Kapitel 7 geprüft.
3. **Eingaben und Fehler:** Jede Eingabe wird geprüft (Zod und Datenbank-Constraints). Fehler müssen im einheitlichen Format aus api.md zurückkommen, ohne interne Details.
4. **Datumsrechnung:** Fristen, Zeitumstellung, Monats- und Jahresgrenzen, das lokale Datum des Browsers (ADR-003).

### Testebenen

| Ebene | Was wird geprüft | Werkzeug | Anzahl |
|---|---|---|---|
| **Unit-Tests** | einzelne Funktionen ohne Datenbank: Priorisierung, Datumsfunktionen, Fristerkennung im Titel, AI-Vorschläge (k-nächste Nachbarn), Schemas, HTTP-Hilfen, Auth-Service, Proxy, Fetch-Hilfe der Oberfläche | Vitest | 143 |
| **Komponententests** | Bedienlogik der Oberfläche: Formular mit Vorschlägen, Aufgabe in der Liste, Schieberegler, Löschen mit Bestätigung; API und AI-Modell ersetzt | Vitest + Testing Library + happy-dom | 12 |
| **Integrationstests API** | Route Handler → Guard → Schemas → Repository → Priorisierung → HTTP-Antwort, mit nachgebautem Supabase im Speicher | Vitest | 35 |
| **Integrationstest Datenbank** | alle Migrationen auf einem echten Postgres: Rechte, RLS, Constraints, `ON DELETE CASCADE` | Vitest + PGlite | 17 |
| **Manuelle Tests** | Oberfläche im Browser, echte Supabase-Instanz (Demo-Ablauf aus mvp.md) | Checkliste in implementation.md, Kapitel 7 | – |
| **AI-Qualität** | Wie gut passen die Vorschläge zu echten Bewertungen? | `npm run evaluate:ai` | – |

### Bewusst nicht automatisch getestet

- **Aussehen der Oberfläche** (Farben, Abstände, Handy-Ansicht) und die einfachen Seiten (Login, Erledigt, Konto): prüfen wir manuell. Die Bedienlogik von Formular und Aufgabenliste ist automatisch getestet.
- **Web Worker mit dem AI-Modell** (`worker.ts`): Das Modell ist ca. 118 MB groß und läuft nur im Browser. Die Verbindung zum Worker (`model.ts`) und die Berechnung danach (`neighbors.ts`) sind getestet, die Qualität misst `npm run evaluate:ai`.
- **Ende-zu-Ende-Tests mit Playwright:** wären der nächste Schritt (siehe Kapitel 8). Sie brauchen eine eigene Supabase-Testinstanz mit Testkonten.

### Regeln

- **Jeder behobene Fehler bekommt einen Test**, der ohne den Fix fehlschlägt. Das haben wir für alle behobenen Fehler nachgeprüft: Fix entfernt → Test rot, Fix wieder drin → Test grün.
- **Tests brauchen nichts von außen:** keine Zugangsdaten, keine laufende Datenbank, kein Internet. So laufen sie bei jedem im Team und in GitHub Actions gleich.
- **Untergrenze für die Abdeckung** in `vitest.config.ts` (90 % Anweisungen, Zeilen und Funktionen, 85 % Zweige). Sinkt sie, schlägt `npm run test:coverage` fehl.
- **Vor jedem Commit:** `npm test`, `npm run lint`, `npm run typecheck`. GitHub Actions macht das zusätzlich bei jedem Push, inklusive Build.

### Von der Anforderung zum Test

Akzeptanzkriterien der Must-Stories aus requirements.md und der Test, der sie prüft. „API“ = `tasks.integration.test.ts`, „Konto“ = `auth.integration.test.ts`, „MVP“ = `mvp.integration.test.ts`, „UI“ = `components.test.tsx`, „DB“ = `database.test.ts`.

| Story | Akzeptanzkriterium | Geprüft durch |
|---|---|---|
| US1 | Registrieren und anmelden, danach sofort angemeldet | Konto: „legt ein Konto an und meldet sofort an“ |
| US1 | Passwort mindestens 8 Zeichen | `auth/schemas.test.ts` (7/8/72/73 Zeichen); Konto: „prüft Passwortlänge und E-Mail“ |
| US1 | Nach erneutem Login sind alle Aufgaben wieder da | MVP |
| US2 | Nur der Titel ist Pflicht, leerer Titel wird abgelehnt | API: „legt eine Aufgabe mit Standardwerten an“, „meldet ungültige Eingaben pro Feld“, „erlaubt 200 Zeichen …“ |
| US3 | Frist setzen und entfernen | API: „ändert nur übergebene Felder und kann die Frist entfernen“ |
| US3 | Frist wird angezeigt, Überfälliges farblich markiert | UI: „zeigt die Frist und markiert nur überfällige Aufgaben“ |
| US4 | Ganze Zahl 1–10, Standard 5 | `tasks/schemas.test.ts`; API: „… mit Standardwerten“; DB: Constraints |
| US5 | Genau die Reihenfolge aus Kapitel 7 | `prioritize.test.ts`; API: „… in der Reihenfolge aus requirements.md, Kapitel 7“ |
| US5 | Nach Änderungen sofort neu sortiert | MVP (Frist auf gestern); UI: Liste lädt nach dem Löschen neu |
| US6 | Verschwindet, erscheint in „Erledigt“, rückgängig machen | API: „abhaken, in der erledigten Liste zeigen und rückgängig machen“ |
| US7 | Titel, Frist und Wichtigkeit ändern | API: „ändert nur übergebene Felder …“; MVP |
| US7 | Löschen erst nach Bestätigung | UI: „löscht erst nach der Bestätigung“ |
| US11 | Passwort nötig, danach Konto und Aufgaben weg, kein Login mehr | Konto: „löscht mit falschem Passwort nichts …“, „löscht das eigene Konto mit allen Aufgaben …“; DB: Cascade |
| NF3 | Passwörter gehasht | nicht getestet: erledigt Supabase Auth, die App speichert kein Passwort |
| NF5 | Nur eigene Daten sichtbar | API: „Trennung zwischen Nutzern“, „zweite Schutzschicht“; DB: RLS |

Nicht automatisch geprüft: NF1 (unter 10 Sekunden anlegen) und NF4 (Browser); beides manuell.

---

## 2. Unit-Tests

| Datei | Was wird geprüft |
|---|---|
| `src/modules/prioritization/prioritize.test.ts` | Regel aus Kapitel 7 und 7.2, Gleichstände, Rundung, Zeitumstellung, Monats- und Jahresgrenzen, gemischte Zeitformate |
| `src/modules/suggestions/parse-due-date.test.ts` | Fristen im Titel: heute/morgen, Wochentage, „nächste Woche Freitag“, Daten mit und ohne Jahr, 29. Februar, Wortteile |
| `src/modules/suggestions/neighbors.test.ts` | Vorschläge aus ähnlichen Aufgaben, Schwellenwerte, eigene erledigte Aufgaben, Gültigkeit der Beispieldaten |
| `src/modules/tasks/schemas.test.ts`, `src/modules/auth/schemas.test.ts` | Eingabeprüfung, Grenzwerte (Passwort 7/8/72/73 Zeichen), unbekannte Felder |
| `src/modules/auth/service.test.ts` | Übersetzung der Supabase-Fehler (z. B. Rate-Limit → 429), Passwortprüfung beendet die zweite Session |
| `src/modules/auth/supabase.test.ts` | Cookies `HttpOnly`, `SameSite=Lax`, `Secure` nur in Produktion |
| `src/proxy.test.ts` | Weiterleitungen für angemeldete und nicht angemeldete Nutzer, erneuerte Cookies bleiben bei Weiterleitungen erhalten |
| `src/lib/http.test.ts` | Fehlerformat, `415` ohne JSON (CSRF-Schutz), `Cache-Control`, keine Details bei `500` |
| `src/lib/api-client.test.ts` | Fetch-Hilfe der Oberfläche: Weiterleitung zum Login nur bei abgelaufener Session |
| `src/lib/explain.test.ts`, `small-helpers.test.ts`, `personal-examples.test.ts` | Begründung der Reihenfolge, Zahlenformat, lokales Datum, Einwilligung für die AI, Umgebungsvariablen |

### Komponententests – `src/components/components.test.tsx` (12 Tests)

Zeichnen die echten Komponenten in einem nachgebauten Browser (happy-dom) und bedienen sie wie ein Nutzer: tippen, klicken, Schieberegler mit Tastatur. Ersetzt sind nur die API und das AI-Modell. Dazu `src/modules/suggestions/model.test.ts` (Unit): Verbindung zum Web Worker, Ladefehler und neuer Versuch.

---

## 3. Integrationstests

### Vollständiger MVP-Anwendungsfall – `src/app/api/mvp.integration.test.ts` (1 Test)

Ein Durchlauf über alle Endpunkte nach dem Demo-Ablauf aus mvp.md: registrieren, Aufgaben anlegen, Reihenfolge prüfen, Frist auf gestern setzen (rückt nach oben), abhaken, abmelden (kein Zugriff mehr), wieder anmelden (alles noch da), löschen. Konto löschen prüft die Konto-API.

### Aufgaben-API – `src/app/api/tasks/tasks.integration.test.ts` (22 Tests)

Ruft die echten Route Handler auf. Ersetzt ist nur Supabase, durch einen Nachbau im Speicher (`src/test/fake-supabase.ts`). Er kann genau die Abfragen, die die App verwendet, und verhält sich wie die echte Datenbank mit RLS: Jeder sieht nur eigene Zeilen, Zeitstempel kommen als `+00:00`.

Beispiele: Aufgaben aus Kapitel 7 anlegen und sortiert abrufen; abhaken, in der erledigten Liste finden und rückgängig machen; zweiter Nutzer bekommt `404`; `401` ohne Anmeldung; `415` ohne JSON; `500` ohne Details bei einem Datenbankfehler.

**Zweite Schutzschicht einzeln geprüft:** Ein Test schaltet RLS im Nachbau aus (wie eine vergessene Migration). Auch dann sieht der zweite Nutzer nichts, weil das Repository selbst nach `user_id` filtert.

### Konto-API – `src/app/api/auth/auth.integration.test.ts` (12 Tests)

Registrieren (auch doppelt, `409`), Login mit falschem und richtigem Passwort, Logout, danach `401` bei der Aufgaben-API, Konto löschen mit falschem Passwort (nichts passiert) und richtigem Passwort (Konto und alle Aufgaben weg, Aufgaben anderer bleiben).

### Datenbank – `supabase/tests/database.test.ts` (17 Tests)

Führt **alle Migrationen** auf einem echten Postgres aus. Dafür nutzen wir [PGlite](https://pglite.dev): Postgres als npm-Paket, läuft direkt in Node, ohne Docker und ohne Installation. Was Supabase zusätzlich mitbringt (Schema `auth`, Rollen `anon` und `authenticated`, Funktion `auth.uid()`), ist am Anfang der Testdatei so nachgebaut, wie Supabase es bereitstellt.

Geprüft: Jeder Nutzer sieht nur eigene Zeilen. `UPDATE`/`DELETE` auf fremde Zeilen betreffen 0 Zeilen (darauf baut die `404`-Logik der API auf, api.md). Man kann keine Aufgabe für einen anderen anlegen oder einem anderen zuschieben. `anon` hat gar keinen Zugriff. Alle `check`-Constraints lehnen ungültige Werte ab und erlauben die Grenzwerte. Beim Löschen eines Nutzers verschwinden seine Aufgaben.

### Grenzen der Integrationstests

- Der Supabase-Nachbau ist nicht Supabase. Echte Besonderheiten (z. B. Fehlercodes neuer Versionen, Token-Erneuerung) fallen nur bei den manuellen Tests oder später bei E2E-Tests auf.
- PGlite ist ein echtes Postgres, aber nicht genau die Version und Konfiguration von Supabase.

---

## 4. Testabdeckung und weitere Qualitätsmetriken

### Testabdeckung

Gemessen mit `@vitest/coverage-v8` über alle `.ts`-Dateien in `src/` (ohne die in Kapitel 1 genannten Ausnahmen).

| | Anweisungen | Zweige | Funktionen | Zeilen |
|---|---|---|---|---|
| vorher | 44,1 % (215/488) | 39,3 % (119/303) | 46,1 % (59/128) | 44,0 % (177/402) |
| nachher | **97,3 %** (533/548) | **95,6 %** (303/317) | **96,0 %** (143/149) | **99,1 %** (451/455) |

Die Messung enthält jetzt auch `model.ts` (Verbindung zum Web Worker), das vorher ausgenommen war. Ohne diese Datei waren es zwischendurch 98,4 %: Ein ehrlicherer Messbereich ist mehr wert als eine höhere Zahl. Die `.tsx`-Dateien zählen weiterhin nicht mit.

Vorher waren nur die reinen Funktionen getestet. Die gesamte API (Route Handler, Repository, Auth, Proxy) hatte 0 %.

Zum Vergleich über **alle** Dateien in `src/`, also auch React-Komponenten und Worker: vorher 24,6 % der Anweisungen.

Nicht abgedeckt sind nur noch einzelne Zweige, z. B. ein Benutzer ohne E-Mail-Adresse beim Konto löschen (gibt es in der App nicht).

### Mutationstest: finden die Tests echte Fehler?

Hohe Abdeckung heißt nur, dass Code ausgeführt wurde, nicht, dass ein Fehler auffällt. Deshalb haben wir 16 typische Fehler absichtlich eingebaut und jeweils alle Tests laufen lassen. Das Skript `scripts/mutation-check.mjs` macht das automatisch und stellt jede Datei danach wieder her (`npm run test:mutations`, ca. 1 Minute):

| | Eingebauter Fehler | Ergebnis |
|---|---|---|
| M1 | Gewichtung 0,6/0,4 vertauscht | erkannt (5 Tests rot) |
| M2 | Frist heute: `<= 0` zu `< 0` | nicht erkannt, **aber kein Fehler**: Bei 0 Tagen ergibt die Formel ohnehin 10. Die Änderung verhält sich gleich („äquivalente Mutation“). |
| M3 | Content-Type-Prüfung (CSRF-Schutz) entfernt | erkannt (6) |
| M4 | `Cache-Control: no-store` entfernt | erkannt (2) |
| M5 | Cookies nicht mehr `HttpOnly` | erkannt (1) |
| M6 | Abhaken setzt kein Datum | erkannt (3) |
| M7 | RLS in der Migration ausgeschaltet | erkannt (4) |
| M8 | Filter `user_id` im Repository entfernt | erst **nicht erkannt**, siehe Kapitel 6 (T2, T3); nach dem neuen Test erkannt, in allen vier Abfragen |
| M9 | Erledigte Liste falsch herum sortiert | erkannt (1) |
| M10 | Passwortprüfung beim Konto löschen übersprungen | erkannt (1) |
| M11 | Constraint für die Wichtigkeit in der Datenbank entfernt | erkannt (2) |
| M12 | Fix R2 rückgängig gemacht | erkannt (1) |
| M13 | Titel in der API bis 2000 statt 200 Zeichen | erst **nicht erkannt**: Nur die Datenbank war getestet, die API hätte mit `500` statt `400` geantwortet. Nach dem neuen Test erkannt (1) |
| M14 | Fix R9 rückgängig gemacht | erkannt (1) |
| M15 | Selbst geänderte Felder werden vom Vorschlag überschrieben | erkannt (1) |
| M16 | Fix R14 rückgängig gemacht | erkannt (2) |

### Weitere Prüfungen

- **ESLint und TypeScript:** 0 Fehler, 0 Warnungen.
- **`npm audit`:** 0 bekannte Schwachstellen, auch nach den neuen Paketen. Neue Pakete nur in Versionen, die mindestens zwei Wochen alt sind (wie in Phase 3): `@vitest/coverage-v8` 5.1.1, `@electric-sql/pglite` 0.6.1, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2, `happy-dom` 21.0.4.
- **Build:** `npm run build` läuft durch.

---

## 5. AI zur Testfallgenerierung

**Tool:** Claude Code (liest das Repository, schreibt Tests, führt sie aus).

**Vorgehen:**

1. Die AI hat zuerst den Code gelesen und die Abdeckung gemessen, um Lücken zu finden (die ganze API hatte 0 %).
2. Pro Modul hat die AI Testfälle nach **Äquivalenzklassen und Grenzwerten** erzeugt, z. B. Passwortlänge 7/8/72/73, Wichtigkeit 0/1/10/11, Frist gestern/heute/morgen, 28./29. Februar, Jahreswechsel, Samstag/Sonntag bei „nächste Woche“.
3. Die **erwarteten Werte** hat die AI aus den Anforderungen abgeleitet (requirements.md, api.md), nicht aus dem Code. Sonst hätte ein Test nur bestätigt, was der Code ohnehin tut.
4. Jeder rote Test wurde untersucht: Ist der Code falsch oder die Erwartung? Beides kam vor (Kapitel 6 und 7).
5. Mit dem Mutationstest (Kapitel 4) wurde geprüft, ob die Tests Fehler wirklich finden.

**Prompt (sinngemäß):**
> „Hier ist die Aufgabenstellung für Phase 4. Prüfe, was schon da ist, und ergänze die fehlenden Punkte: Teststrategie, Unit-Tests, mindestens zwei Integrationstests, Code-Review, Testabdeckung, docs/testing.md.“

**Beispiel – Fristerkennung im Titel:** Die AI hat Sätze erzeugt, die Nutzer wirklich tippen („Arzt am Montag morgen“, „nächste Woche Freitag Abgabe“, „Kapitel 3.2. lesen“). Zwei davon haben Fehler im Code gezeigt (R2, R3).

---

## 6. Fehlerhafte oder unvollständige AI-Ergebnisse

AI-Ergebnisse sind nicht automatisch richtig, weder der Code aus Phase 3 noch die Tests aus Phase 4. Diese Fälle haben wir gefunden:

### Im Code aus Phase 3 (AI-generiert)

| | Problem | Wie gefunden |
|---|---|---|
| R1 | `z.email().trim()` sollte Leerzeichen entfernen. In Zod 4 läuft `trim()` aber erst **nach** der E-Mail-Prüfung: „ anna@example.com“ (z. B. kopiert) war ungültig. Der Code sah richtig aus, hat aber nie funktioniert. | Code-Review, dann mit Test bestätigt |
| R2, R3 | Fristerkennung: Die Reihenfolge der Regeln war für einfache Fälle richtig, für zusammengesetzte Angaben falsch (Kapitel 7). | AI-generierte Testfälle |
| R4 | Drei von acht Route Handlern ohne `handleErrors`. Die AI hatte das Muster in Phase 3 nicht überall angewendet. | Code-Review |

### In den Tests aus Phase 4 (AI-generiert)

| | Problem | Wie gefunden | Korrektur |
|---|---|---|---|
| T1 | Falsche Erwartung: Die AI nahm an, dass Zod eine Prüfung über das ganze Objekt (`refine`) überspringt, wenn schon ein Feld falsch ist. Zod 4 führt sie trotzdem aus. | Test war rot, Code war richtig | Erwartung im Test korrigiert |
| T2 | Unvollständig: Der Supabase-Nachbau wendete RLS immer an. Damit konnte kein Test zeigen, ob der Filter `user_id` im Code wirklich da ist. | Mutationstest M8 | Nachbau kann RLS ausschalten, neuer Test „zweite Schutzschicht“ |
| T3 | Unvollständig: Der neue Test aus T2 legte zuerst nur eine **erledigte** Aufgabe an. Die offene Liste war dadurch immer leer, auch ohne Filter. | Mutationstest M8 für jede Abfrage einzeln | zusätzlich eine offene Aufgabe angelegt |
| T4 | Fehlalarm im Review: „bis Ende des Monats“ behält den ganzen Text als Titel. Die AI hielt das zuerst für einen Fehler. Es ist Absicht: Ohne die Angabe wäre der Titel leer. | Nachlesen im Code und im vorhandenen Test | kein Fix nötig |

### Im Review aus Phase 4 (AI-generiert)

| | Problem | Wie gefunden | Korrektur |
|---|---|---|---|
| T5 | Unvollständig: Der erste Review ließ die React-Komponenten aus und prüfte „Wartbarkeit“ und „Duplikationen“ nicht, obwohl die Aufgabenstellung beides verlangt. In diesem Teil steckten sechs weitere Fehler. | Vergleich des Berichts mit der Aufgabenstellung | zweiter Durchgang, R9–R20 |
| T6 | Fehlalarm im zweiten Durchgang: Die App stürzt ab, wenn der Browser `localStorage` sperrt. Stimmt im Code, ist aber nicht erreichbar: Wer das sperrt, sperrt auch Cookies und kommt gar nicht über das Login hinaus. | Ablauf aus Nutzersicht durchdacht | kein Fix nötig |

**Lehre:** Ein grüner Test beweist wenig, wenn er auch bei falschem Code grün wäre. Erst der Mutationstest hat T2 und T3 gezeigt. Die betroffenen Zeilen waren da schon von Tests ausgeführt, die Abdeckung hat also nichts angezeigt.

---

## 7. Systematischer AI-Code-Review

### Vorgehen

**Zwei Durchgänge.** Im ersten hat Claude Code den gesamten Code außer den React-Komponenten gelesen (Route Handler, Module, Proxy, Migrationen, Hilfsfunktionen) und ihn nacheinander aus vier Blickwinkeln geprüft. Eine Checkliste pro Blickwinkel:

| Blickwinkel | Fragen |
|---|---|
| **Sicherheit** | Kommt die Nutzer-ID nur aus der Session? Gibt es überall beide Schutzschichten? Sind Cookies `HttpOnly`? CSRF-Schutz bei allen Endpunkten mit Body? Gelangen Details von Fehlern nach außen? Wo wird der Secret Key verwendet? |
| **Korrektheit** | Stimmt der Code mit requirements.md, api.md und data-model.md überein? Prüfen API und Datenbank dieselben Regeln? |
| **Fehlerbehandlung** | Antwortet jeder Endpunkt auch bei Ausnahmen im Fehlerformat aus api.md? |
| **Datum und Text** | Zeitzonen, Monats- und Jahresgrenzen, deutsche Formulierungen in Aufgabentiteln |

Der zweite Durchgang hat die Lücken geschlossen: React-Komponenten, Hooks und die Verbindung zum Web Worker, mit zwei weiteren Blickwinkeln:

| Blickwinkel | Fragen |
|---|---|
| **Bedienlogik** | Was sieht der Nutzer, wenn das Speichern fehlschlägt? Bleiben veraltete Werte stehen? Geht alles auch mit der Tastatur? |
| **Wartbarkeit und Komplexität** | Gibt es dieselbe Regel oder Konstante an zwei Stellen? Welche Datei macht zu viel? |

**Regel:** Jeder Befund wurde **vor** einer Änderung mit einem kleinen Test oder Versuch bestätigt. Vermutungen allein führten zu keinem Fix (siehe T4).

### Ergebnisse

| | Befund | Schwere | Status |
|---|---|---|---|
| R1 | E-Mail mit Leerzeichen am Rand wird bei Registrierung und Login abgelehnt (`trim()` nach der Prüfung, siehe Kapitel 6) | mittel | **behoben** in `src/modules/auth/schemas.ts`, Tests in `auth/schemas.test.ts` und `auth.integration.test.ts` |
| R2 | „Arzt am Montag morgen“ ergibt die Frist **morgen**, und „Montag“ bleibt im Titel. Die Regel für „morgen“ wurde vor den Wochentagen geprüft. | mittel | **behoben**: Wochentage zuerst, Tageszeit („morgen“, „abend“, …) gehört zum Wochentag. Test in `parse-due-date.test.ts` |
| R3 | „nächste Woche Freitag“ ergibt den Freitag **dieser** Woche, und „nächste Woche“ bleibt im Titel | mittel | **behoben**: eigene Regel für Wochentag in der nächsten Kalenderwoche (beide Reihenfolgen). Test in `parse-due-date.test.ts` |
| R4 | Registrieren, Login und Logout ohne `handleErrors`: Bei einer Ausnahme (z. B. fehlende Umgebungsvariable) kam nicht das Fehlerformat aus api.md | niedrig | **behoben**, Test in `auth.integration.test.ts` |
| R5 | „Kapitel 3.2. lesen“ wird als Frist 3. Februar erkannt | niedrig | offen, bewusst: Das erkannte Datum steht mit ✨ im Formular und lässt sich vor dem Speichern löschen. Eine Regel dagegen würde echte Daten wie „Abgabe 3.2.“ verpassen. |
| R6 | Zeitempfindlichkeit „hoch“ ohne Frist: Das Alter der Aufgabe wird mit dem UTC-Datum von `createdAt` berechnet. Eine Aufgabe, die in Österreich zwischen 0 und 1 Uhr (Sommerzeit: 2 Uhr) angelegt wurde, zählt einen Tag älter. | niedrig | offen: Dringlichkeit ist dann um 1 zu hoch, nur in dieser Stunde. Lösung wäre, das lokale Anlegedatum zu speichern. |
| R7 | Ein Titel nur aus unsichtbaren Zeichen (z. B. Zero-Width-Space) ist erlaubt. Die Länge zählt Emojis doppelt (UTF-16), die Datenbank einfach. | niedrig | offen: Die API ist dadurch nur strenger als die Datenbank, nie lockerer. |
| R8 | Logout beendet **alle** Sessions des Nutzers auf allen Geräten (Supabase-Standard `scope: "global"`) | Hinweis | Entscheidung fürs Team: Ist das gewünscht? Sonst `signOut({ scope: "local" })`. |

**Zweiter Durchgang: Oberfläche**

| | Befund und Ursache | Schwere | Status |
|---|---|---|---|
| R9 | Tippt man „Bachelorarbeit“ und dann etwas ohne Vorschlag, blieben Wichtigkeit 10 und „mehrere Wochen“ stehen und wären gespeichert worden. Ursache: Ohne Vorschlag wurde nur der Hinweis gelöscht, nicht die Werte. | mittel | **behoben** in `TaskForm.tsx` |
| R10 | Schlägt das Abhaken fehl (z. B. kein Netz), blieb das Häkchen gesetzt, obwohl die Aufgabe offen ist. Ursache: Das Kästchen hatte einen eigenen Zustand, unabhängig von den Daten. | mittel | **behoben** in `TaskItem.tsx` |
| R11 | Schieberegler verlor nach jedem Tastendruck den Fokus, mit der Tastatur war nur ein Schritt möglich. Ursache: `key={task.progress}` erzeugte das Element nach dem Speichern neu. | mittel | **behoben** in `ProgressSlider.tsx` |
| R12 | Fortschritt wurde doppelt gespeichert (beim Loslassen und beim Verlassen). Nach einem Fehler zeigte der Regler den nicht gespeicherten Wert. | niedrig | **behoben** in `ProgressSlider.tsx` |
| R13 | Startet der Web Worker nicht, blieb der Schalter für immer bei „lädt … 0 %“. Ursache: kein `onerror`, die wartenden Anfragen bekamen nie eine Antwort. | niedrig | **behoben** in `model.ts` |
| R14 | Widersprüchliche Begründung, z. B. „noch 14 Tage Arbeit: wird knapp · kann noch warten“. Ursache: „kann noch warten“ hing nur an der Zeitempfindlichkeit, nicht an der Dringlichkeit. | mittel | **behoben** in `explain.ts` |

Alle sechs Tests waren vor dem Fix rot. Zusätzlich im echten Chrome geprüft (R9 bis R11), mit echtem AI-Modell und einem lokalen Ersatz für Supabase.

**Zweiter Durchgang: Wartbarkeit, Komplexität, Duplikationen**

| | Befund | Status |
|---|---|---|
| R15 | Das Alter einer Aufgabe wurde in `explain.ts` und `prioritize.ts` getrennt berechnet: Begründung und Reihenfolge hätten auseinanderlaufen können. | **behoben**: beide nutzen `daysBetween()` |
| R16 | Standardwerte im Formular (5, „normal“) und der Name des AI-Modells standen je an zwei Stellen. | **behoben**: je eine Konstante |
| R17 | `TaskForm.tsx` macht drei Dinge: Formular, Fristerkennung, AI-Vorschläge (ca. 300 Zeilen). | offen: Die Vorschläge könnten in einen eigenen Hook. Kein Fehler, und das Verhalten ist jetzt durch Tests abgesichert. |
| R18 | Die rote Fehlermeldung steht viermal, die Rückfrage beim Löschen zweimal fast gleich im Code. | offen, bewusst: wenige Zeilen ohne Logik |
| R19 | Schlägt das Abmelden fehl, erscheint keine Meldung. Die Session bleibt aktiv, der Nutzer landet wieder in der Liste. | offen, niedrig |
| R20 | Supabase liefert standardmäßig höchstens 1000 Zeilen pro Abfrage. Wer mehr offene Aufgaben hat, sieht nicht alle. | offen, für diese App unrealistisch; nicht nachgestellt |

### Ohne Befund geprüft

- Nutzer-ID kommt überall aus der Session (`getUser()`, geprüft beim Auth-Server), nie aus dem Request. Schemas sind `strict`.
- Beide Schutzschichten (RLS und Filter `user_id`) in allen vier Abfragen; fremde Aufgaben liefern `404`.
- Secret Key nur in `src/modules/account/service.ts`, mit eigenem Client ohne Cookies.
- Cookies `HttpOnly` und `SameSite=Lax`; alle Endpunkte mit Body verlangen JSON.
- `500` ohne Details nach außen; kein Wert mit `NEXT_PUBLIC_`.
- Regeln in Zod und in den `check`-Constraints der Datenbank stimmen überein (Titel, Wichtigkeit, Aufwand, Fortschritt, Zeitempfindlichkeit).

---

## 8. Offene Punkte

- **Ende-zu-Ende-Tests mit Playwright** für den Demo-Ablauf aus mvp.md. Voraussetzung: ein eigenes Supabase-Testprojekt mit Testkonten.
- **Unabhängiges Testset für die AI-Vorschläge** (ca. 100 Aufgaben, die das Team selbst bewertet), wie in ai-usage.md Phase 3b geplant. Ist noch nicht umgesetzt; die bisherigen Werte sind deshalb eher optimistisch.
- R5–R8 und R17–R20 aus dem Review (siehe oben).
