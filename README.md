# SmartTaskManager – PAI Group 5

**Aufgabenverwaltung mit automatischer Priorisierung**

SmartTaskManager ist eine Web-App zur Aufgabenverwaltung, die Aufgaben automatisch nach Frist und Wichtigkeit sortiert. So sehen Nutzer auf einen Blick, womit sie anfangen sollten.

## Problem

Viele Menschen haben zu viele Aufgaben und wissen nicht, womit sie anfangen sollen. Normale To-do-Listen zeigen nur eine Liste, helfen aber nicht beim Priorisieren. Dadurch werden wichtige Aufgaben vergessen oder zu spät erledigt.

## Lösung

- Aufgaben mit **Frist** und **Wichtigkeit (1–10)** anlegen
- Die App **sortiert automatisch**: je näher die Frist und je höher die Wichtigkeit, desto weiter oben steht die Aufgabe
- Nutzer können Aufgaben **anpinnen**, wenn sie mit der Sortierung nicht einverstanden sind
- **Erinnerungen** in der App vor Ablauf der Frist

## Zielgruppe

| Gruppe | Typische Aufgaben |
|---|---|
| Studierende | Abgaben, Prüfungen |
| Berufstätige | Projekte, Termine |
| Privatpersonen | Viele Alltagsaufgaben |

## Wichtigste Anwendungsfälle

1. Aufgabe schnell anlegen
2. Sehen, was heute am wichtigsten ist
3. Aufgabe als erledigt markieren
4. An Fristen erinnert werden

## MVP-Scope

Das MVP enthält nur die Must-Anforderungen:

- Registrierung und Login
- Aufgaben anlegen, bearbeiten, löschen
- Frist und Wichtigkeit angeben
- Automatische Sortierung
- Aufgaben abhaken
- Konto mit allen Aufgaben löschen (DSGVO)

Erinnerungen, Anpinnen und Kategorien folgen nach dem MVP. Details siehe [docs/mvp.md](docs/mvp.md).

**Erweiterung nach dem MVP – smarte Priorisierung:**

- Aufwand, Fortschritt (Schieberegler) und Zeitempfindlichkeit fließen in die Dringlichkeit ein (requirements.md Kapitel 7.2)
- Erkennt die Frist schon beim Tippen („bis Freitag“) und schlägt Wichtigkeit, Aufwand und Zeitempfindlichkeit vor, mit einem kleinen AI-Modell, das kostenlos im Browser läuft. Ob es geladen wird, entscheidest du per Schalter (ADR-005, ADR-006)
- Jede Aufgabe zeigt, warum sie an ihrer Stelle steht
- Die Vorschläge lernen aus deinen erledigten Aufgaben; auf der Konto-Seite siehst du, wie gut sie dich treffen

## Live-Version

<https://smarttaskmanager-amber.vercel.app> (Vercel, Region Frankfurt). Für die Registrierung reicht eine beliebige Adresse im E-Mail-Format, es werden keine E-Mails verschickt.

## Setup und Start

### Voraussetzungen

- Node.js 22.12 oder neuer (mit npm); die Tests laufen mit älteren Versionen nicht
- Ein kostenloses Konto bei [Supabase](https://supabase.com)

### 1. Abhängigkeiten installieren

```bash
git clone https://github.com/mahanf01/SmartTaskManager.git
cd SmartTaskManager
npm ci
```

`npm ci` installiert genau die Versionen aus `package-lock.json`.

### 2. Supabase-Projekt anlegen (einmalig pro Team)

1. Auf supabase.com ein neues Projekt anlegen, **Region: Frankfurt (eu-central-1)**. Die Region lässt sich später nicht ändern (NF5).
2. **E-Mail-Bestätigung ausschalten:** Authentication → Sign In / Providers → Email → „Confirm email“ deaktivieren (requirements.md #15). Ohne diesen Schritt schlägt die Registrierung fehl.
3. **Mindestlänge des Passworts:** im selben Bereich auf 8 Zeichen setzen (US1).
4. **Tabelle anlegen:** SQL Editor öffnen und die Migrationen der Reihe nach ausführen (Inhalt einfügen, „Run“):
   1. [`supabase/migrations/20261207120000_create_tasks.sql`](supabase/migrations/20261207120000_create_tasks.sql)
   2. [`supabase/migrations/20261208120000_add_effort_progress_sensitivity.sql`](supabase/migrations/20261208120000_add_effort_progress_sensitivity.sql)
   3. [`supabase/migrations/20261208130000_add_effort_multi_week.sql`](supabase/migrations/20261208130000_add_effort_multi_week.sql)

### 3. Zugangsdaten eintragen

```bash
cp .env.example .env.local
```

In `.env.local` die drei Werte aus dem Supabase-Dashboard eintragen (Project Settings → API Keys, Project URL unter Data API bzw. „Connect“):

| Variable | Wert |
|---|---|
| `SUPABASE_URL` | Project URL, z. B. `https://abcdefghijklm.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable Key (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | Secret Key (`sb_secret_…`), nur für „Konto löschen“ |

`.env.local` ist in `.gitignore` und wird nie committet. Der Secret Key umgeht alle Zugriffsregeln der Datenbank: nicht weitergeben, nicht in den Code schreiben.

### 4. Starten

```bash
npm run dev
```

Die App läuft unter <http://localhost:3000>. Fehlen Umgebungsvariablen, nennt die Fehlermeldung die fehlenden Namen.

### Weitere Befehle

| Befehl | Zweck |
|---|---|
| `npm test` | alle Tests (Vitest): 143 Unit-Tests, 12 Komponententests, 52 Integrationstests für API und Datenbank; braucht keine Datenbank ([testing.md](docs/testing.md)) |
| `npm run test:coverage` | Tests mit Testabdeckung, HTML-Bericht in `coverage/` |
| `npm run test:mutations` | Mutationstest: Finden die Tests absichtlich eingebaute Fehler? |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run evaluate:ai` | Qualität der AI-Vorschläge an Testaufgaben messen (lädt das Modell, ca. 118 MB) |
| `npm run build` und `npm start` | Produktions-Build lokal starten |

### Deployment auf Vercel

Entweder das Repository in Vercel importieren oder mit der CLI aus dem Projektordner deployen:

```bash
npx vercel login
npx vercel link
npx vercel env add SUPABASE_URL production   # ebenso die beiden Keys
npx vercel deploy --prod
```

Die Region Frankfurt ist in `vercel.json` festgelegt.

## Projektphasen

| Phase | Inhalt | Status |
|---|---|---|
| Phase 1 | Anforderungsanalyse: Problem, Zielgruppe, User Stories, Anforderungen, MoSCoW, MVP-Scope, Prüfung auf Widersprüche | ✅ abgeschlossen |
| Phase 2 | Architektur & Design: Architekturvarianten, Technologiewahl, Architekturdiagramm, Datenmodell, API-Design, ADRs, Hosting-Vergleich | ✅ abgeschlossen |
| Phase 3 | Implementierung des MVP mit AI-Unterstützung | ✅ abgeschlossen |
| Phase 4 | Testen und Qualität: Teststrategie, Unit- und Integrationstests, AI-Code-Review, Testabdeckung, Mutationstest | ✅ abgeschlossen |

## Dokumentation

| Dokument | Inhalt |
|---|---|
| [README.md](README.md) | Projektüberblick (dieses Dokument) |
| [docs/requirements.md](docs/requirements.md) | User Stories, funktionale und nichtfunktionale Anforderungen, Priorisierung, Priorisierungsregel, Widersprüche und Unklarheiten |
| [docs/mvp.md](docs/mvp.md) | MVP-Scope: Demo-Anwendungsfall, enthaltene und ausgeschlossene Funktionen |
| [docs/architecture.md](docs/architecture.md) | Architekturvarianten, Entscheidung, Technologien, C4-Diagramme, Risiken |
| [docs/data-model.md](docs/data-model.md) | Datenmodell: ER-Diagramm, Tabellen, SQL-Migration |
| [docs/api.md](docs/api.md) | API-Design: REST-Endpunkte, Datenformate, Fehler |
| [docs/hosting.md](docs/hosting.md) | Hosting-Vergleich: Anbieter, Kosten, Gratis-Limits, Entscheidung |
| [docs/diagrams/](docs/diagrams/) | Architektur- und Sequenzdiagramm als Bild |
| [docs/adr/](docs/adr/) | Architecture Decision Records |
| [docs/implementation.md](docs/implementation.md) | Implementierung: Projektstruktur, technische Entscheidungen, Abweichungen von der Architektur |
| [docs/testing.md](docs/testing.md) | Teststrategie, Tests, Testabdeckung, Ergebnisse des AI-Code-Reviews |
| [docs/ai-usage.md](docs/ai-usage.md) | Einsatz von AI in Phase 1 bis 4 und Reflexion |

## Team

PAISE – Gruppe 5
