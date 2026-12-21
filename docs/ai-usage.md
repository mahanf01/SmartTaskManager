# AI-Einsatz und Reflexion – SmartTaskManager

Dieses Dokument beschreibt, wie AI in Phase 1 (Anforderungsanalyse), Phase 2 (Architektur & Design), Phase 3 (Implementierung) und Phase 4 (Testen und Qualität) eingesetzt wurde und was wir daraus gelernt haben.

## Eingesetzte Tools

| Tool | Zweck |
|---|---|
| Claude (Chat) | Ideen sammeln, User Stories formulieren, Anforderungen auf Widersprüche prüfen |
| Claude Code | Phase 1: Aufbereitung der Ergebnisse als Markdown-Dokumentation (README, requirements, mvp, ai-usage), Review gegen die Aufgabenstellung. Phase 2: Architekturvarianten, Entwürfe für architecture, data-model, api, hosting und ADRs, Recherche mit Websuche, Review durch mehrere unabhängige AI-Prüfer. Phase 3: Code in kleinen Schritten generieren, Fehler analysieren, Refactoring. Phase 4: Testfälle erzeugen, Code-Review, Testabdeckung und Mutationstest auswerten |

## Einsatz in der Anforderungsanalyse

### 1. Ideen sammeln

**Prompt:**
> „Welche Funktionen braucht eine Task-App mit automatischer Priorisierung?“

**Ergebnis:** Eine Liste möglicher Funktionen (z. B. Fristen, Wichtigkeit, Erinnerungen, Kategorien, Teamfunktionen, Kalender-Anbindung).

**Was wir übernommen haben:** Die Kernfunktionen für die Priorisierung (Frist, Wichtigkeit, automatische Sortierung) sowie Erinnerungen und Kategorien. Teamfunktionen und Kalender-Anbindung haben wir bewusst als *Won't (vorerst)* eingestuft, um den Umfang klein zu halten.

### 2. User Stories formulieren

**Prompt (sinngemäß):**
> „Bringe diese Rohideen in das Format ‚Als … möchte ich … damit …‘.“

**Ergebnis:** Ausformulierte User Stories US1–US10.

**Was wir angepasst haben:** Formulierungen vereinfacht und an unsere Zielgruppe angepasst; die Skala für die Wichtigkeit haben wir selbst auf 1–10 festgelegt.

### 3. Anforderungen prüfen

**Prompt:**
> „Finde Widersprüche und unklare Stellen in diesen Anforderungen.“

**Ergebnis:** Die AI hat u. a. folgende Punkte gefunden:

- Die Priorisierungsregel war nicht definiert („Was ist wichtig?“).
- Automatische Sortierung (US5) und manuelle Priorität (US10) widersprechen sich.
- Aufgaben ohne Frist waren nicht berücksichtigt.
- Der Zeitpunkt für Erinnerungen war offen.
- NF1 („schnell anlegen“) war nicht messbar.

**Unsere Entscheidungen:** Die Lösungen (z. B. „Manuelle Priorität hat immer Vorrang“, „Erinnerung 1 Tag vor der Frist“, „unter 10 Sekunden“) haben wir als Team getroffen. Die AI hat Probleme aufgezeigt, die Entscheidung lag bei uns. Details siehe [requirements.md – Kapitel 8](requirements.md#8-widersprüche-und-unklarheiten).

### 4. Dokumentation

Mit Claude Code wurden die Ergebnisse in die Markdown-Dokumente dieses Repositories überführt. Dabei wurden zusätzlich ergänzt:

- Akzeptanzkriterien pro User Story
- Zuordnung User Stories ↔ funktionale Anforderungen
- ein konkreter Formelvorschlag für die Priorisierungsregel
- weitere offene Punkte (#6–#10 in Kapitel 8)

Diese Ergänzungen waren zunächst als **Vorschläge** gekennzeichnet. Das Team hat sie im Rahmen des Reviews (Abschnitt 5) geprüft und entschieden.

### 5. Review der Phase-1-Dokumente

**Prompt (sinngemäß):**
> „Hier ist die Aufgabenstellung für Phase 1. Passt unsere Dokumentation dazu?“

**Ergebnis:** Claude Code hat die Dokumente mit den geforderten Deliverables und der Definition of Done verglichen und u. a. gefunden:

- Das Deliverable `docs/mvp.md` fehlte; ausgeschlossene Funktionen waren nirgends ausdrücklich aufgelistet.
- Die Phasen-Tabelle im README beschrieb Phase 2 falsch („Continuous Deployment → Vercel“) und legte damit eine Hosting-Plattform fest, bevor Alternativen verglichen wurden.
- Die offenen Punkte #6–#10 waren noch nicht entschieden, obwohl sie Datenmodell und Hosting in Phase 2 beeinflussen.
- Die Formel war nur ein „Vorschlag“ – damit war US5 nicht testbar.
- Neue Unklarheiten: Wo landen erledigte Aufgaben (US6)? Über welchen Kanal kommt die Erinnerung (US8)?
- Ein Widerspruch in der eigenen früheren Formel (siehe unten).

Zu jedem Punkt hat die AI Optionen mit einer Empfehlung genannt. Das Team hat die Optionen geprüft und die Empfehlungen übernommen; die Entscheidungen stehen in [requirements.md – Kapitel 8](requirements.md#8-widersprüche-und-unklarheiten) (#6–#14). Aus der DSGVO-Entscheidung (#7) entstand die neue Story US11 (Konto löschen). Anschließend hat Claude Code `docs/mvp.md` erstellt und README und requirements.md angepasst. US12 und die Entscheidungen #15–#18 kamen in Phase 2 hinzu (siehe dort).

**Beispiel für einen korrigierten AI-Vorschlag:** Der ursprüngliche Formelvorschlag (aus Schritt 4) sortierte Aufgaben ohne Frist immer unter alle Aufgaben mit Frist. Dadurch stand „Wichtigkeit 10 ohne Frist“ unter „Wichtigkeit 1, Frist in 30 Tagen“ – obwohl unsere Regel sagt, dass Wichtigkeit schwerer gewichtet ist. Erst die zweite Prüfung hat diesen Fehler aufgedeckt. Jetzt erhalten Aufgaben ohne Frist die Dringlichkeit 1 und werden über denselben Score sortiert. Das macht die Regel konsistent und die Umsetzung einfacher (kein Sonderfall).

## Grundsatz

**Die Ergebnisse der AI wurden immer selbst geprüft und angepasst.** Die AI diente als Werkzeug zum Strukturieren und Hinterfragen – nicht als Entscheider.

## Reflexion

### Was gut funktioniert hat

- **Schneller Einstieg:** Aus einer groben Idee entstand in kurzer Zeit eine umfangreiche Funktionsliste.
- **Einheitliches Format:** Die AI hat Rohideen zuverlässig in sauber formulierte User Stories übersetzt.
- **Kritischer Blick:** Die Prüfung auf Widersprüche hat Lücken aufgedeckt, die uns selbst nicht aufgefallen waren – vor allem den Konflikt zwischen automatischer und manueller Priorisierung.

### Grenzen und Probleme

- **Zu viele Ideen:** Die AI schlägt eher zu viele Funktionen vor. Die Abgrenzung des MVP mussten wir selbst vornehmen.
- **Keine Entscheidungen:** Bei Widersprüchen nennt die AI mehrere Möglichkeiten, die Entscheidung für eine Lösung muss das Team treffen.
- **Unpräzise Formulierungen:** Vorschläge wie „schnell“ oder „einfach“ sind nicht messbar und mussten konkretisiert werden.
- **Kontext fehlt:** Die AI kennt unsere Zielgruppe und unseren Zeitrahmen nicht, wenn man sie nicht ausdrücklich nennt.
- **Fehler in eigenen Vorschlägen:** Die von der AI vorgeschlagene Formel enthielt einen Widerspruch zu unserer eigenen Regel. Dass die AI ihn später selbst gefunden hat, zeigt: Auch AI-Vorschläge, die plausibel aussehen, müssen gegen die Anforderungen geprüft werden.

### Was wir gelernt haben

- Gute Ergebnisse hängen stark von präzisen Prompts ab – je mehr Kontext (Zielgruppe, Umfang), desto brauchbarer die Antwort.
- AI eignet sich besonders gut als „Reviewer“, um eigene Anforderungen auf Lücken und Widersprüche zu prüfen – am besten, indem man ihr die Aufgabenstellung mitgibt, damit sie gegen konkrete Kriterien prüft.
- Jede AI-Ausgabe muss kritisch geprüft werden; Verantwortung und Entscheidungen bleiben beim Team.

---

# Phase 2 – Architektur & Design

## 1. Architekturvarianten erarbeiten

**Tool:** Claude Code

**Prompt (sinngemäß):**
> „Vergleiche Architekturvarianten für unser MVP. Das Team kennt Next.js und Vercel.“

**Ergebnis:** Drei Varianten (A: modularer Monolith mit Next.js, B: getrenntes Frontend und Backend, C: Next.js mit Backend-as-a-Service wie Supabase), Microservices als bewusst verworfen. Bewertung anhand der Anforderungen aus Phase 1, Empfehlung Variante A. Zusätzlich hat die AI Risiken identifiziert, u. a. das Zeitzonenproblem bei der Priorisierung (R1) – siehe [architecture.md](architecture.md).

**Unsere Entscheidung:** Variante A übernommen.

## 2. Kritisch hinterfragt: Login und Datenbank

**AI-Empfehlung:** Für das Login eine Bibliothek wie Auth.js oder Better Auth, für den Datenbankzugriff ein ORM wie Prisma oder Drizzle. Variante C (Supabase) wurde u. a. mit der Begründung abgewertet, die Zugriffsregeln in Supabase seien „neues Wissen fürs Team“.

**Unser Einwand:** Diese Annahme war falsch – im Team gibt es Erfahrung mit Supabase aus mehreren Projekten. Supabase bietet Login und Datenbank in einem Dienst.

**Ergebnis:** Wir bleiben bei Variante A, nutzen aber Supabase als Infrastruktur für Datenbank und Login. Dadurch fallen zwei offene Technologieentscheidungen (Auth-Bibliothek, ORM) weg, weniger eigener sicherheitskritischer Code ist nötig, und die Bewertung von Variante C beim Team-Know-how wurde korrigiert. Die Grenze zu Variante C bleibt klar: Der Browser greift nie direkt auf die Datenbank zu, die Geschäftslogik läuft auf dem eigenen Server.

**Lehre:** Die AI hat eine Annahme über unser Team getroffen, ohne sie zu kennen. Ihre Empfehlung war technisch plausibel, aber für unsere Situation nicht die beste. Kontext, den nur das Team hat (Vorerfahrung), muss aktiv eingebracht werden.

## 3. Kritisch hinterfragt: Begründung gegen Variante C

**Unsere Frage:** „Ist nicht ohnehin klar, dass man Variante C nicht macht?“

**Antwort der AI:** Nein – C ist ein verbreiteter, von Supabase vorgesehener Ansatz und wäre für unsere App umsetzbar. Gerade deshalb ist C die aussagekräftigste Alternative. Dabei hat die AI eine Schwäche in ihrer eigenen Begründung eingeräumt: Sie hatte C u. a. verworfen, weil die Sortierlogik im Browser „vom Nutzer manipulierbar“ sei – in ADR-003 aber selbst festgehalten, dass ein Nutzer damit nur seine eigene Ansicht verändert.

**Ergebnis:** Das Manipulations-Argument wurde gestrichen. Die Begründung stützt sich jetzt auf belastbare Punkte: Konto löschen braucht ohnehin Server-Code (Admin-Schlüssel), zwei Schutzschichten statt einer, explizite REST-API. Die Bewertungstabelle in [architecture.md](architecture.md) wurde fairer gestaltet (Testbarkeit bei C hochgestuft, Kriterien „Konto löschen“ und „Explizite API“ ergänzt).

**Lehre:** Die AI liefert Argumente, die plausibel klingen, aber nicht immer zueinander passen. Erst die Nachfrage hat den Widerspruch zwischen zwei Dokumenten sichtbar gemacht.

## 4. Hosting recherchieren

**Tool:** Claude Code mit Websuche

**Prompt (sinngemäß):**
> „Recherchiere aktuelle Preise und Gratis-Limits für das Hosting und vergleiche die Anbieter.“

**Vorgehen:** Die Websuche lieferte überwiegend Blogs von Drittanbietern, die sich teilweise widersprachen (z. B. bei Funktionslaufzeiten und Freikontingenten). Die AI hat die entscheidenden Angaben deshalb auf den offiziellen Seiten von Vercel, Supabase, Netlify, Render und Hetzner nachgeprüft. Angaben, die nur aus Drittquellen stammen, sind in [hosting.md](hosting.md) gekennzeichnet.

**Was die Recherche verändert hat:**

- **Eigene frühere Aussage korrigiert:** Die AI hatte zuvor geschrieben, der eingebaute E-Mail-Versand von Supabase „genügt für die Demo“ von „Passwort zurücksetzen“. Laut offizieller Doku liefert er aber nur an Adressen von Team-Mitgliedern (2 pro Stunde). F10 braucht daher einen eigenen SMTP-Dienst – korrigiert in architecture.md (R7), requirements.md (#16) und mvp.md.
- **Neues Risiko gefunden:** Vercel bietet einen Vertrag zur Auftragsverarbeitung (DPA) nur ab dem Pro-Tarif. Für das Semester mit Testdaten akzeptiert, für einen Echtbetrieb dokumentiert.
- **Region bestätigt:** Vercel führt Funktionen standardmäßig in Washington aus; im Gratis-Tarif lässt sich eine Region (Frankfurt) wählen. Ohne diese Einstellung wären App und Datenbank auf zwei Kontinenten.
- **Alternativen begründet verworfen:** Render Free (ca. 1 Minute Kaltstart, Datenbank nach 30 Tagen gelöscht), Railway (kein Gratis-Tarif).

**Lehre:** Aussagen der AI zu Preisen und Limits sind ohne Quelle nicht verlässlich – selbst eine plausible Aussage („genügt für die Demo“) war falsch. Auch die Websuche allein reicht nicht: Drittquellen widersprechen sich, maßgeblich sind die offiziellen Seiten mit Abrufdatum.

## 5. Review durch mehrere AI-Prüfer („Council“)

**Tool:** Claude Code, drei parallel arbeitende Prüf-Agenten, die nur lesen durften

**Auftrag (sinngemäß):** „Geht das Projekt durch und prüft, ob alles für Phase 2 passt.“ Jeder Prüfer hatte einen anderen Blickwinkel und bekam die Dokumente, aber nicht die Einschätzung der AI, die sie geschrieben hatte:

1. **Prüfer-Sicht:** Abgleich mit Aufgabenstellung, Bewertungsschwerpunkten und Definition of Done
2. **Konsistenz:** IDs, Prioritäten, Formel, Datenmodell, API, Diagramme und ADRs dokumentübergreifend
3. **Technik:** SQL, Zugriffsregeln, Supabase/Next.js, API-Design, Sicherheit, Mermaid-Syntax

**Wichtigste Funde und was wir geändert haben:**

| Fund | Änderung |
|---|---|
| Die Aussage „nur E-Mail und Passwort-Hash gespeichert“ ist falsch – Supabase speichert auch IP-Adressen in Sitzungen und Protokollen, die beim Konto-Löschen nicht mitgelöscht werden | NF5 korrigiert, offener Punkt #17, Risiko R11 |
| Session-Cookies von Supabase sind standardmäßig **nicht** HTTP-only | Explizite Cookie-Konfiguration in api.md und ADR-002 |
| Kommazahlen beim Score machen den Gleichstand-Vergleich unzuverlässig | Interne Sortierung mit ganzen Zahlen (requirements.md Kapitel 7) |
| Demo-Schritt in mvp.md konnte die Beispiel-Reihenfolge nicht erzeugen | Demo-Ablauf korrigiert, Gleichstand-Regel wird jetzt sichtbar vorgeführt |
| `today`-Parameter funktioniert nicht mit vom Server gerenderten Seiten | Listenseite als Client Component festgelegt (ADR-003, api.md) |
| CSRF, Session-Erneuerung, Rate-Limiting, 404 unter RLS, PATCH-Details fehlten | In api.md ergänzt; Risiken R8–R10 |
| „Registrierung meldet vergebene E-Mail“ widerspricht „Reset verrät keine E-Mail“ | Als bewusster Kompromiss dokumentiert |
| Vergleichstabelle bevorzugte Variante A, REST-Begründung war zirkulär bzw. hypothetisch („native App“) | Tabelle neu bewertet, Gewichtung erklärt; REST mit Testbarkeit begründet |
| Vorschau-Deployments und Tests hätten die Produktivdatenbank genutzt | Zweites Supabase-Projekt für Entwicklung (hosting.md) |

**Team-Entscheidungen dazu:** Konto löschen nur nach erneuter Passworteingabe (#18); ADR-003 blieb zunächst „vorgeschlagen“ und wurde danach vom Team angenommen.

**Danach vereinfacht:** Wir haben gefragt, ob das Ergebnis nicht „over-engineered“ ist. Die AI hielt die Architektur für angemessen, nannte aber Details, die für unser Projekt zu viel sind. Daraufhin haben wir die `Origin`-Prüfung (`403`) gestrichen, den Ablauf von „Passwort zurücksetzen“ gekürzt und das zweite Supabase-Projekt sowie Playwright als optional eingestuft. Außerdem haben wir die Diagramme gekürzt (C4-Ebene 3 gestrichen). Die Tabelle oben zeigt den Stand vor dieser Vereinfachung.

**Nicht übernommen:** Ein Prüfer meinte, „Vercel Hobby nur nicht-kommerziell“ stehe in Vercels Fair-Use-Richtlinien. Die Recherche hatte genau diese Seite ohne Treffer durchsucht. Da sich die Aussagen widersprechen, bleibt die Angabe in hosting.md als „nur aus Drittquellen“ gekennzeichnet.

## 6. Zweiter AI-Entwurf im Team (PR #2)

Ein Teammitglied hat unabhängig davon mit Claude Code eine eigene Architektur entworfen (Pull Request #2). Beide Entwürfe kamen bei den Grundlagen zum selben Ergebnis: Next.js-Monolith, Hosting auf Vercel, Score nicht speichern. Unterschiede gab es vor allem hier:

| Thema | Entwurf in PR #2 | Gewählt |
|---|---|---|
| Datenbank | Neon mit Prisma | Supabase (PostgreSQL) |
| Login | Auth.js | Supabase Auth |
| Lokales Datum | Zeitzone im Nutzerkonto | Browser schickt `today` ([ADR-003](adr/003-lokales-datum-als-api-parameter.md)) |
| Erinnerungen | Cron-Job und E-Mail | Hinweis in der App |

**Unsere Entscheidung:** Supabase bringt Datenbank und Login in einem Dienst mit und ersetzt damit Neon und Auth.js. Das ist einfacher. Auth.js sehen wir als veraltet an, von den eigenständigen Bibliotheken hätten wir Better Auth genommen ([ADR-002](adr/002-supabase-fuer-datenbank-und-auth.md)).

**Lehre:** Zwei AI-Entwürfe zum selben Projekt können sich deutlich unterscheiden. Die AI liefert Vorschläge, auswählen und begründen müssen wir.

# Reflexion Phase 2

> Von Claude Code auf Basis des Projektverlaufs und von Stichworten des Teams formuliert.

### Was gut funktioniert hat

- **Alternativen schnell sichtbar:** Die AI hat in kurzer Zeit drei ernsthafte Varianten mit Diagrammen und einer Bewertung nach unseren Anforderungen geliefert. Das war eine gute Grundlage für unsere Entscheidung.
- **Risiken früh erkannt:** Die AI hat das Zeitzonenproblem bei der Priorisierung (R1) schon im Entwurf aufgezeigt. Es hat zu einer eigenen Architekturentscheidung (ADR-003) geführt.
- **Recherche mit Quellen:** Auf die Nachfrage „Warum recherchieren, ist doch kostenlos?“ hat die AI begründet, warum Gratis-Tarife Bedingungen haben, die unsere Anforderungen betreffen. Die Recherche hat tatsächlich Wichtiges gefunden (Standard-Region USA, DPA erst ab Vercel Pro, E-Mail-Versand nur an Team-Adressen).
- **Mehrere unabhängige Prüfer:** Das Review mit drei AI-Prüfern hat echte technische Fehler gefunden, die in den Entwürfen plausibel aussahen.

### Grenzen und Probleme

- **Falsche Annahmen über uns:** Die AI hat angenommen, wir kennen Supabase nicht, und darauf eine Empfehlung gebaut. Erst unser Einwand hat zu einer besseren Lösung geführt.
- **Plausibel, aber falsch:** Mehrere Aussagen klangen überzeugend und waren falsch – „eingebauter E-Mail-Versand genügt für die Demo“, „HTTP-only-Cookies“, „nur E-Mail und Passwort-Hash gespeichert“. Ohne Recherche und Review wären sie in der Abgabe gelandet.
- **Widersprüche zwischen Dokumenten:** Die AI hat Variante C mit einem Argument (Manipulierbarkeit) verworfen, das sie an anderer Stelle selbst entkräftet hatte. Aufgefallen ist das erst, als wir zu Variante C nachgefragt haben und die AI ihre Begründung noch einmal geprüft hat.
- **Viel Text, viel Detail:** Die AI erzeugt schnell umfangreiche Dokumente. Es kostet Zeit, alles so weit zu verstehen, dass man es selbst erklären kann (z. B. RLS, CSRF, DPA).
- **AI prüft AI:** Auch das Council besteht aus AI-Prüfern. Auch die Bewertung ihrer Funde hat großteils die AI vorgenommen; wir haben die zwei offenen Punkte entschieden (Passwort beim Konto löschen, Status von ADR-003). In einem Punkt (Vercel nicht-kommerziell) widersprach ein Prüfer der Recherche.

### Was wir gelernt haben

- Kontext, den nur das Team hat (Vorerfahrung, Präferenzen), müssen wir **am Anfang** einbringen – nicht erst, wenn eine Empfehlung schon steht.
- „Warum?“ fragen lohnt sich: Unsere Nachfragen (Recherche, Variante C) haben jeweils zu besseren Begründungen geführt.
- Fakten zu Preisen, Limits und Vendor-Verhalten nur mit offizieller Quelle und Datum übernehmen.
- Review funktioniert am besten mit expliziten Kriterien (Aufgabenstellung, Definition of Done) und mehreren getrennten Blickwinkeln.
- Die Verantwortung bleibt bei uns: Jede Entscheidung in den ADRs müssen wir selbst erklären und verteidigen können.

### Unsere eigene Einschätzung

**Wo wir unsicher waren:** Beim Monolithen waren wir uns am Anfang nicht sicher. Ein getrenntes Backend (Variante B) trennt die Zuständigkeiten klarer, bedeutet für uns aber zwei Anwendungen, zwei Deployments und mehr Abstimmung. Für eine App mit einer Tabelle und einem kleinen Team wäre das unnötig kompliziert. Wir sind deshalb zum Schluss gekommen, dass der Monolith für dieses Projekt am besten passt. Die Aufteilung in Module war uns dabei wichtig, damit der Code trotzdem übersichtlich bleibt und die Priorisierung für sich getestet werden kann.

**Wo wir uns sicher waren:** Der Tech-Stack war für uns ein klarer Sieger. Next.js bringt Oberfläche und API in einem Projekt mit, Vercel übernimmt das Deployment, und wir haben mit beiden schon gearbeitet. So können wir uns auf die eigentliche Funktion konzentrieren, statt uns zuerst in neue Werkzeuge einzuarbeiten. Uns ist bewusst, dass diese Vorliebe unsere Entscheidung beeinflusst hat. Deshalb war der Vergleich mit anderen Varianten und Hosting-Anbietern sinnvoll, auch wenn er unsere Wahl am Ende bestätigt hat.

**Was wir gut erklären können:** Den Aufbau der App (Browser, Next.js-App, Supabase), die Priorisierungsregel und die Gründe für unsere Entscheidungen. Bei den Sicherheitsthemen kennen wir die Idee dahinter: RLS sorgt dafür, dass die Datenbank jedem Nutzer nur seine eigenen Aufgaben zeigt, und der CSRF-Schutz verhindert, dass fremde Websites im Namen eines angemeldeten Nutzers Anfragen auslösen. Die technischen Details wollen wir uns bei der Umsetzung genauer ansehen.

**Was wir in Phase 3 anders machen:** Wir wollen der AI gezielt verschiedene Rollen geben, zum Beispiel Entwickler, Tester und Security-Reviewer. Das Council hat gezeigt, dass getrennte Blickwinkel Fehler finden, die in einem einzelnen Gespräch nicht auffallen. Davon erwarten wir uns genauere Antworten und bessere Qualität. Außerdem wollen wir unseren Kontext gleich am Anfang mitgeben und Code erst übernehmen, wenn wir ihn selbst verstehen.

---

# Phase 3 – Implementierung

**Tool:** Claude Code (liest das Repository, schreibt Code, führt Build, Linter, Typprüfung und Tests aus).

**Vorgehen:** Kein „Bau mir die App“-Prompt. Die AI hat das MVP in kleinen Schritten umgesetzt, jeder Schritt wurde sofort geprüft (`npm test`, `npm run lint`, `npm run typecheck`, `next build`) und einzeln committet. Die Reihenfolge folgt der Architektur: Projekt, Priorisierung mit Tests, Migration, Supabase-Clients, Auth-API, Aufgaben-API, Konto löschen, Oberfläche. Die Git-Historie auf dem Branch `phase-3` zeigt diese Schritte.

**Prompt zum Start (sinngemäß):**
> „Hier ist die Aufgabenstellung für Phase 3. Setze das MVP auf Basis von architecture.md, data-model.md und api.md um, in kleinen, einzeln geprüften Schritten.“

## 1. Neue Funktion generieren: Priorisierungsregel

**Prompt (sinngemäß):**
> „Implementiere die Priorisierungsregel aus requirements.md Kapitel 7 als reine Funktion `prioritize(tasks, today)` und schreibe Tests mit dem Beispiel aus Kapitel 7 und dem Demo-Ablauf aus mvp.md.“

**Ergebnis:** `src/modules/prioritization/` mit `prioritize.ts`, `dates.ts` und 12 Tests. Die Tests prüfen die Reihenfolge aus Kapitel 7, den Demo-Schritt 4 (Gleichstand bei 8,2, frühere Frist gewinnt), die Zeitumstellung und Rundungsfehler (0,6 × 6 + 0,4 × 4).

**Iterationen (komplexere Funktion):**

1. Erste Version: Sortierung mit Hilfsfeld `sortKey`, das am Ende wieder entfernt wurde.
2. Der Linter meldete das entfernte Feld als „unbenutzt“. Der erste Fix der AI (Feld per `delete` entfernen und das Ergebnis per Typumwandlung zurechtbiegen) bestand zwar den Linter, brach aber die TypeScript-Prüfung (siehe Abschnitt 3).
3. Finale Version: Sortierschlüssel getrennt von der Aufgabe gehalten, Vergleich in zwei benannte Funktionen (`compareDueDates`, `compareCreatedAt`) aufgeteilt. Dabei wurde auch der Vergleich von `createdAt` von Textvergleich auf Zeitvergleich umgestellt: Die Datenbank liefert Zeitstempel als `+00:00`, die API als `Z` – ein Textvergleich wäre bei gemischten Formaten falsch.

## 2. Veraltetes Wissen der AI: Next.js 16 und Supabase

**Problem:** Die AI kannte Next.js 16.4 und die aktuelle Version von `@supabase/ssr` nicht aus ihrem Training. Das neue Next.js-Projekt enthielt eine Datei `AGENTS.md` mit dem Hinweis, vor dem Schreiben von Code die mitgelieferte Doku zu lesen.

**Was die AI dort gefunden hat:**

- Die in Phase 2 geplante „Middleware“ heißt seit Next.js 16 **Proxy** (`proxy.ts`). Mit dem alten Namen hätte die AI eine veraltete Datei angelegt.
- `@supabase/ssr` übergibt beim Setzen der Cookies zusätzlich Cache-Header, die verhindern, dass ein CDN die Session eines Nutzers an andere ausliefert. Der Proxy setzt diese Header jetzt.
- Bestätigt: Die Cookies sind standardmäßig **nicht** `HttpOnly` (Phase-2-Aussage aus dem Council-Review). Die App setzt `HttpOnly` explizit.

**Lehre:** Bei aktuellen Framework-Versionen ist die mitgelieferte Doku verlässlicher als das Wissen der AI. Der Hinweis in `AGENTS.md` hat genau das bewirkt.

## 3. AI-Code korrigiert: Lint-Fix bricht die Typprüfung

**AI-Vorschlag:** Um die Lint-Warnung „`_sortKey` ist unbenutzt“ zu beheben, hat die AI das Feld mit `delete` entfernt und das Ergebnis mit `as T & Priority` umgewandelt. Linter und Tests waren grün, der Commit war schon gemacht.

**Fehler:** Erst die anschließende TypeScript-Prüfung (`tsc --noEmit`) schlug fehl: Die Typumwandlung war unzulässig. Die AI hatte nach dem Fix nur Linter und Tests laufen lassen, nicht die Typprüfung.

**Korrektur:** Statt die Typumwandlung zu erzwingen (`as unknown as …`), wurde die Sortierung umgebaut (siehe Abschnitt 1, Iteration 3). Seitdem läuft vor jedem Commit auch `npm run typecheck`.

**Lehre:** Ein Fix, der eine Warnung verschwinden lässt, ist nicht automatisch richtig. Erst alle Prüfungen zusammen zeigen, ob der Code stimmt.

## 4. Refactoring: Laden der Listen

**Ausgangslage:** Die Seiten „Offen“ und „Erledigt“ enthielten denselben Code zum Laden und Neuladen. Die neue React-Lint-Regel `react-hooks/set-state-in-effect` meldete ihn als Fehler.

**Erster AI-Vorschlag:** Die Regel mit `eslint-disable` abschalten. Verworfen, weil damit nur die Meldung verschwindet und die Doppelung bleibt.

**Umsetzung:** Gemeinsamer Hook `useTasks` (`src/lib/use-tasks.ts`): lädt die Liste, bricht veraltete Antworten ab und lädt nach jeder Änderung neu. Beide Seiten sind dadurch deutlich kürzer.

## 5. Abhängigkeiten und Sicherheit geprüft

- **Versionen:** Die AI hat nur Paketversionen installiert, die mindestens zwei Wochen alt waren (`npm install --before=…`), und alle Versionen exakt festgelegt. Frisch veröffentlichte Versionen sind das häufigste Einfallstor für kompromittierte Pakete.
- **`npm audit`:** meldete eine kritische Schwachstelle in `cross-spawn` (nur über ESLint, nur unter Windows ausnutzbar) und eine niedrige in `minimatch`. Mit `npm audit fix` behoben, jetzt 0 Schwachstellen.
- **Wenige Pakete:** Zusätzlich zum Next.js-Projekt nur `@supabase/supabase-js`, `@supabase/ssr`, `zod` und `vitest`.
- **Zugangsdaten:** nur in `.env.local` (in `.gitignore`), Vorlage in `.env.example`. Kein Wert mit `NEXT_PUBLIC_`-Präfix, der Secret Key wird nur im Modul `account` gelesen.

## 6. Weitere Unterschiede zwischen Plan und Umsetzung

Die Abweichungen von der Architektur aus Phase 2 sind in [implementation.md, Kapitel 5](implementation.md#5-abweichungen-von-der-architektur) dokumentiert (u. a. Proxy nur vor Seiten, `secure`-Cookie nur in Produktion).

---

# Phase 3b – Erweiterung „smarte Priorisierung“

Nach dem MVP hat das Team gefragt, was an der App eigentlich „smart“ ist. Die ehrliche Antwort der AI: nur eine feste Formel. Daraus entstand im Dialog die Erweiterung um Aufwand, Fortschritt, Zeitempfindlichkeit und Vorschläge (US13–US16).

## 1. Design im Dialog: die AI lag beim Faktor Zeit daneben

**Prompt:** „Was ist an dem im Moment smart?“ und danach „Wie wäre es mit so einer Browser-AI? Sollte kostenlos sein.“

**Verlauf:**

| Schritt | Vorschlag der AI | Einwand des Teams | Ergebnis |
|---|---|---|---|
| 1 | Begründung anzeigen; Cloud-AI wegen DSGVO und Kosten eher nicht | Browser-AI, kostenlos | lokales Modell im Browser |
| 2 | kleines generatives Modell, das Frist und Wichtigkeit liefert | „Kann man das Datum nicht in einen int umwandeln?“ | Modell rechnet keine Daten, der Code liefert die Zahlen |
| 3 | Modell soll die Zeit **nicht** beachten, sonst zählt sie doppelt | „Zeit ist doch auch wichtig“ – und nicht linear: Ein Tag ohne Küche putzen ist schlimmer als ein Tag weniger Lernen drei Wochen vor der Prüfung | neues Merkmal **Zeitempfindlichkeit**: Das Modell bewertet einmal, *wie* eine Aufgabe auf Zeit reagiert; der Code rechnet täglich mit den Resttagen |
| 4 | Aufwand als Feld | „Manche Aufgaben sind nicht nach einem Mal fertig“ | Fortschritt als Schieberegler, Restaufwand und Puffer |
| 5 | Bachelorarbeit: Zeitempfindlichkeit „niedrig“ | „Eine Woche vor der Deadline ist sie doch kritisch, sie bleibt ja nicht durchgehend niedrig“ | Nachgerechnet: D lag eine Woche vorher erst bei 2. Ursache war nicht die Kurve, sondern die größte Aufwandsstufe (3 Tage). Neue Stufe „mehrere Wochen“ (14 Tage), Beschriftung präzisiert (requirements.md #21) |

**Unterschied AI-Vorschlag und Ergebnis:** Die AI hatte Zeit und Semantik strikt getrennt und den Einwand in Schritt 3 zunächst nur als „Doppelzählung“ gesehen. Der Hinweis des Teams, dass Zeitdruck je nach Aufgabe unterschiedlich wirkt, war der eigentliche Gewinn der Erweiterung. Die Lösung verbindet beides: Das Modell liefert die Semantik einmal beim Anlegen, die Formel bleibt deterministisch (requirements.md Kapitel 7.2, #20).

## 2. AI-Vorschlag verworfen: generatives Modell → Embedding-Modell

**Vorschlag der AI im Gespräch:** Transformers.js mit einem kleinen generativen Modell (Qwen2.5-0.5B, ca. 500 MB), das Wichtigkeit und Aufwand als Text ausgibt.

**Bei der Umsetzung geändert:** Die AI hat beim Prüfen der Modellgrößen vorgeschlagen, stattdessen ein Embedding-Modell (118 MB) mit Vergleich gegen bewertete Beispielaufgaben zu nehmen. Gründe: gleicher Titel ergibt immer denselben Vorschlag, keine Textantwort, die man parsen muss, viermal kleiner, läuft ohne WebGPU. Die Entscheidung ist in ADR-005 festgehalten.

**Lehre:** Der erste Vorschlag im Gespräch war plausibel, aber nicht geprüft. Erst der Blick auf Modellgrößen und Browser-Unterstützung hat die bessere Variante gezeigt.

## 3. AI-Vorschläge gemessen statt geglaubt

**Prompt (sinngemäß):** „Prüfe, wie gut die Vorschläge an Aufgaben sind, die nicht in den Beispielen stehen.“

**Ergebnis:** Auswertungsskript `scripts/evaluate-suggestions.mts` mit 28 Testaufgaben. Die Soll-Bewertung der Testaufgaben und der rund 50 Beispiele hat die AI vorgeschlagen; das Team muss sie noch durchsehen, denn die Messung ist nur so gut wie diese Bewertung. Danach hat die AI zwei Modelle und verschiedene Einstellungen verglichen (Auszug):

| Variante | Wichtigkeit Ø Abweichung | ±1 | Aufwand | Zeitempf. |
|---|---|---|---|---|
| MiniLM, 5 Nachbarn, Gewicht hoch 2 (erste Version) | 1,07 | 79 % | 75 % | 75 % |
| MiniLM, 1 Nachbar | 1,32 | 82 % | 75 % | 79 % |
| multilingual-e5-small, 3 Nachbarn | 0,86 | 89 % | 75 % | 64 % |
| **MiniLM, 5 Nachbarn, Gewicht hoch 4 (gewählt)** | **0,93** | **79 %** | **75 %** | **79 %** |

Gewählt wurde die ausgewogenste Variante, nicht der beste Einzelwert. Einschränkung: Ausgewählt an denselben 28 Aufgaben, die Werte sind daher eher optimistisch. Für Phase 4 ist ein getrenntes Testset sinnvoll.

**Typische Fehler:**

- „Masterarbeit Kapitel 3“ → Wichtigkeit 5 statt 9, ähnlichstes Beispiel war „Buch lesen“. Das Modell kennt den Zusammenhang Masterarbeit – Bachelorarbeit nicht gut genug.
- „Bettwäsche wechseln“ → Zeitempfindlichkeit niedrig statt hoch, ähnlichstes Beispiel „Miete überweisen“ (wegen „wechseln“/„überweisen“?).
- Allgemeine Beispiele wie „Übungsblatt abgeben“ tauchen bei vielen Anfragen als Nachbar auf. Die höhere Gewichtung (hoch 4) dämpft das.

**Bewusst nicht gemacht:** Die Fehlerfälle als Beispiele nachzutragen, nur damit das Testset besser aussieht. Das hätte die Messung wertlos gemacht.

## 4. Fristen mit Regeln statt AI

Die AI hat vorgeschlagen, die Frist nicht vom Modell erkennen zu lassen, sondern mit Regeln (`parse-due-date.ts`). Sie hat Regeln und Tests gemeinsam geschrieben, darunter Grenzfälle wie „bis Montag“ an einem Montag (nächste Woche), „3.1.“ im Dezember (nächstes Jahr), „in 1 Monat“ am 31.01. (28.02.) und Wortteile wie „Morgenroutine“, die nicht als „morgen“ gelten dürfen.

## 5. Versuch: mehr Beispiele – Ergebnis schlechter

**Frage des Teams:** „Würden mehr Beispiele die Vorschläge verbessern?“

**Erwartung der AI:** ja, weil die Fehler aus Abschnitt 3 nach Lücken in den Beispielen aussahen. Vorher festgelegt: Bewertungsregeln für einheitliche Beispiele (jetzt oben in `examples.ts`), Testaufgaben werden nicht nachgetragen, Ergebnis wird so dokumentiert, wie es kommt.

**Versuch:** 73 neue Beispiele für die Lücken (Abschlussarbeit, Haushalt im Detail, Tiere, Arbeit, Behörden, Auto, Digitales), insgesamt 124.

| Variante | Wichtigkeit Ø Abweichung | ±1 | Aufwand | Zeitempf. |
|---|---|---|---|---|
| 51 Beispiele (bisher) | 0,93 | 79 % | 75 % | 79 % |
| 124 Beispiele, gleiche Einstellungen | 1,18 | 68 % | 68 % | 79 % |
| 124 Beispiele, beste Einstellung neu gesucht (7 Nachbarn) | 1,00 | 71 % | 75 % | 79 % |
| 124 Beispiele, Modell multilingual-e5-small | 0,79 | 93 % | 68 % | 71 % |

**Warum schlechter:** Das Modell misst, ob zwei Texte *vom Gleichen handeln*, nicht ob sie *gleich wichtig* sind. Mit mehr Beispielen findet es öfter einen thematisch nahen, aber falsch bewerteten Nachbarn: „Stromrechnung überweisen“ landete bei „Alte Elektrogeräte entsorgen“ (Strom ≈ Elektro), „Bettwäsche wechseln“ bei „Wohnung ausmalen“.

**Wie aussagekräftig:** wenig. Bei 28 Testaufgaben sind 10 Prozentpunkte genau 3 Aufgaben. Die Unterschiede liegen im Bereich des Zufalls. Sicher ist nur: Mehr Beispiele haben **keine messbare Verbesserung** gebracht. Die e5-Variante wäre bei der Wichtigkeit besser, bei Aufwand und Zeitempfindlichkeit schlechter. Weiteres Suchen nach der besten Einstellung am selben Testset hätte nur das Testset auswendig gelernt.

**Entscheidung:** zurück zu den 51 Beispielen; die Bewertungsregeln bleiben. Für Phase 4: Das Team schreibt ein größeres, unabhängiges Testset (z. B. 100 Aufgaben), bevor Beispiele oder Modell weiter geändert werden.

**Lehre:** Die naheliegende Verbesserung hat nicht funktioniert. Ohne Messung wäre die schlechtere Version ausgeliefert worden.

## 6. Idee des Teams: aus erledigten Aufgaben lernen

**Vorschlag des Teams:** Erledigte Aufgaben sollen als Beispiele dienen, weil sie konkreter und an den Nutzer angepasst sind, mit der Sorge, dass das Problem aus Abschnitt 5 wiederkommt.

**Einschätzung der AI:** Das Problem aus Abschnitt 5 entstand durch thematisch nahe, aber anders bewertete Beispiele. Eigene Aufgaben wiederholen sich dagegen oft fast wörtlich („Küche putzen“ jede Woche), und ihre Bewertung ist per Definition die des Nutzers. Damit nur solche Wiederholungen zählen, hat die AI die Ähnlichkeit typischer Paare gemessen und eine Schwelle von 0,75 gewählt (implementation.md, Kapitel 9).

**Unterschied zum Vorschlag:** Das Team wollte beim Abhaken Werte eintragen lassen. Die AI hat davon abgeraten: Die Werte stehen schon in der Aufgabe, und ein Pflichtschritt beim Erledigen widerspricht NF1. Umgesetzt ohne Zusatzformular; ein optionaler Klick „Aufwand war weniger / passt / mehr“ ist als nächster Schritt vorgemerkt.

**Messung:** Ein festes Testset geht hier nicht, weil jeder Nutzer andere Aufgaben hat. Deshalb misst die Konto-Seite mit den eigenen erledigten Aufgaben (leave-one-out), mit und ohne eigene Beispiele. Ergebnisse aus echter Nutzung: noch offen.

## 7. Idee des Teams: Schalter statt Button, Laden mit Zustimmung

**Verlauf:**

| Schritt | Team | AI | Ergebnis |
|---|---|---|---|
| 1 | „Das Modell im Hintergrund laden, damit man nicht so lange warten muss“ | riet davon ab, es für alle sofort zu laden (150 MB ungefragt, Ruckeln, NF2); schlug vor: aus dem Cache vorladen, beim Klick ins Titelfeld starten, Web Worker | – |
| 2 | Popup beim ersten Besuch: Modell laden ja/nein; bei „Nein“ später erneut fragen | übernommen, besser als der eigene Vorschlag, weil nichts ungefragt geladen wird | Zustimmungsdialog |
| 3 | „Statt Vorschlag ein Schalter, damit man nicht jedes Mal klicken muss“ | ergänzte zwei Regeln: Selbst geänderte Felder werden nicht überschrieben, und „bis Freitag“ verschwindet erst beim Anlegen aus dem Titel, nicht beim Tippen | Schalter, Vorschläge beim Tippen (ADR-006) |

**Unterschied AI-Vorschlag und Ergebnis:** Der AI-Vorschlag aus Schritt 1 hätte das Modell beim Klick ins Titelfeld ungefragt geladen. Die Lösung des Teams mit ausdrücklicher Zustimmung ist datensparsamer und für den Nutzer nachvollziehbarer.

**Selbst getestet statt nur gebaut:** Die AI hat den Web Worker nicht nur gebaut, sondern in einem Headless-Chrome per DevTools-Protokoll durchgespielt (Dialog, Laden, Tippen, manuelles Überschreiben, „Nein“, Neuladen). Dabei fiel ein Anzeigefehler auf („Fr., 11.12..“ mit doppeltem Punkt), der vor der Übergabe behoben wurde.

---

# Phase 4 – Testen und Qualität

**Tool:** Claude Code. Alle Details, Zahlen und Befunde stehen in [testing.md](testing.md); hier nur das Wichtigste zum AI-Einsatz.

**Prompt zum Start (sinngemäß):**
> „Hier ist die Aufgabenstellung für Phase 4. Prüfe, was schon da ist, und ergänze die fehlenden Punkte.“

## 1. Testfälle mit AI erzeugt

Die AI hat Testfälle nach Äquivalenzklassen und Grenzwerten erzeugt und die erwarteten Werte aus requirements.md und api.md abgeleitet, nicht aus dem Code. Ergebnis: 158 neue Tests (49 → 207), davon 52 Integrationstests für API und Datenbank. Testabdeckung 44 % → 97 % der Anweisungen.

## 2. AI-Code-Review findet Fehler im AI-Code aus Phase 3

Der Review aus vier Blickwinkeln (Sicherheit, Korrektheit, Fehlerbehandlung, Datum und Text) fand vier Fehler, die Tests, Linter und manuelle Tests in Phase 3 nicht gezeigt hatten. Beispiel: `z.email().trim()` sah richtig aus, hat aber nie Leerzeichen entfernt, weil `trim()` in Zod 4 erst nach der Prüfung läuft. Alle vier sind behoben und mit Tests abgesichert ([testing.md, Kapitel 7](testing.md#7-systematischer-ai-code-review)).

## 3. Auch AI-Tests können falsch oder unvollständig sein

- Eine Erwartung war falsch (Verhalten von Zod 4 falsch angenommen).
- Zwei Tests waren unvollständig: Sie wären auch grün geblieben, wenn der Filter `user_id` im Code fehlt. Die Abdeckung zeigte das nicht, erst der **Mutationstest** (absichtlich eingebaute Fehler).
- Ein Befund im Review war ein Fehlalarm.

**Lehre:** Ein grüner Test sagt nur etwas, wenn er bei falschem Code rot wird. Deshalb prüfen wir die Tests selbst mit `npm run test:mutations`.

## 4. Auch der AI-Review selbst war unvollständig

Der erste Review klang vollständig, hatte aber die React-Komponenten ausgelassen und Wartbarkeit und Duplikationen nicht geprüft. Aufgefallen ist das erst beim Vergleich mit der Aufgabenstellung. Der zweite Durchgang fand dort sechs weitere Fehler, z. B. dass ein alter Vorschlag im Formular stehen blieb und mitgespeichert worden wäre (R9). Ein Befund war wieder ein Fehlalarm (T6).

**Lehre:** Bei einem AI-Review zählt nicht nur, was gefunden wurde, sondern auch, was gar nicht angeschaut wurde. Die Liste der geprüften Dateien und Fragen gehört deshalb zum Ergebnis.
