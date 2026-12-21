# SmartTaskManager – PAI Group 5

**Aufgabenverwaltung mit automatischer Priorisierung**

SmartTaskManager ist eine Web-App zur Aufgabenverwaltung, die Aufgaben automatisch nach Frist und Wichtigkeit sortiert. So sehen Nutzer auf einen Blick, womit sie anfangen sollten.

## Problem

Viele Menschen haben zu viele Aufgaben und wissen nicht, womit sie anfangen sollen. Normale To-do-Listen zeigen nur eine Liste, helfen aber nicht beim Priorisieren. Dadurch werden wichtige Aufgaben vergessen oder zu spät erledigt.

## Lösung

- Aufgaben mit **Frist** und **Wichtigkeit (1–10)** anlegen
- Die App **sortiert automatisch**: je näher die Frist und je höher die Wichtigkeit, desto weiter oben steht die Aufgabe
- Später geplant, noch nicht umgesetzt: Aufgaben **anpinnen** und **Erinnerungen** vor Ablauf der Frist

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

Die App läuft komplett lokal: Next.js auf deinem Rechner, die Datenbank (Supabase) in Docker. Ein Cloud-Konto ist dafür nicht nötig. Internet braucht nur der erste Start (Docker-Images) und die AI-Vorschläge, wenn man sie einschaltet (das Modell kommt von Hugging Face).

### Voraussetzungen

- Node.js 22.12 oder neuer (mit npm); die Tests laufen mit älteren Versionen nicht
- Docker, gestartet: unter Windows und macOS [Docker Desktop](https://www.docker.com/products/docker-desktop/), unter Linux Docker Engine
- Freie Ports 3000 (App) und 54321–54323 (Datenbank, Studio)

Getestet unter Linux. macOS und Windows sollten mit Docker Desktop genauso funktionieren, wurden aber nicht ausprobiert.

### 1. Abhängigkeiten installieren

```bash
git clone https://github.com/mahanf01/SmartTaskManager.git
cd SmartTaskManager
npm ci
```

`npm ci` installiert genau die Versionen aus `package-lock.json`, auch die Supabase-CLI.

### 2. Datenbank starten

```bash
npm run db:start
```

Beim ersten Mal lädt Docker die Images von Supabase, das dauert einige Minuten. Danach passiert automatisch:

- die Migrationen aus [`supabase/migrations/`](supabase/migrations/) legen die Tabelle mit allen Zugriffsregeln an
- [`supabase/seed.sql`](supabase/seed.sql) legt ein Demo-Konto mit 19 Beispielaufgaben an. Ihre Fristen gelten ab dem ersten Start; `npm run db:reset` setzt sie auf heute zurück
- die Einstellungen aus [`supabase/config.jsonc`](supabase/config.jsonc) gelten: keine E-Mail-Bestätigung, Passwort mindestens 8 Zeichen

### 3. Zugangsdaten eintragen

```bash
npm run --silent db:env > .env.local
```

Das schreibt Adresse und Keys der lokalen Datenbank nach `.env.local` und überschreibt eine vorhandene Datei. Diese Keys gelten nur auf deinem Rechner. Unter Windows in PowerShell stattdessen:

```powershell
npm run --silent db:env | Out-File -Encoding utf8 .env.local
```

### 4. Starten

```bash
npm run dev
```

Die App läuft unter <http://localhost:3000>. Anmelden mit dem Demo-Konto **demo@example.com** / **demo1234** oder ein neues Konto registrieren (eine beliebige Adresse im E-Mail-Format reicht).

Die Datenbank selbst siehst du in Supabase Studio unter <http://127.0.0.1:54323>.

### Datenbank stoppen oder zurücksetzen

| Befehl | Zweck |
|---|---|
| `npm run db:stop` | Datenbank stoppen, die Daten bleiben erhalten |
| `npm run db:reset` | alle lokalen Daten löschen, Migrationen und Demo-Daten neu einspielen |

### Weitere Befehle

| Befehl | Zweck |
|---|---|
| `npm test` | alle Tests (Vitest): 143 Unit-Tests, 12 Komponententests, 52 Integrationstests für API und Datenbank; braucht weder Docker noch Internet ([testing.md](docs/testing.md)) |
| `npm run test:coverage` | Tests mit Testabdeckung, HTML-Bericht in `coverage/` |
| `npm run test:mutations` | Mutationstest: Finden die Tests absichtlich eingebaute Fehler? |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run evaluate:ai` | Qualität der AI-Vorschläge an Testaufgaben messen (lädt das Modell, ca. 118 MB) |
| `npm run build` und `npm start` | Produktions-Build lokal starten |

### Mit Supabase in der Cloud statt Docker

So läuft die [Live-Version](https://smarttaskmanager-amber.vercel.app):

1. Auf supabase.com ein Projekt anlegen, **Region: Frankfurt (eu-central-1)** (NF5).
2. Authentication → Sign In / Providers → Email: „Confirm email“ ausschalten (requirements.md #15) und die Mindestlänge des Passworts auf 8 setzen (US1).
3. Im SQL Editor die Dateien aus [`supabase/migrations/`](supabase/migrations/) der Reihe nach ausführen.
4. `cp .env.example .env.local` und die drei Werte aus Project Settings → API Keys eintragen. Der Secret Key umgeht alle Zugriffsregeln: nie weitergeben, nie committen.

Deployt ist die App auf Vercel (Region Frankfurt, festgelegt in `vercel.json`) mit denselben drei Umgebungsvariablen und `ONNXRUNTIME_NODE_INSTALL=skip`. Details in [docs/implementation.md](docs/implementation.md).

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
