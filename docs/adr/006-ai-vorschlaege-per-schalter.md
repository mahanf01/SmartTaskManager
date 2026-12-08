# ADR-006: AI-Vorschläge per Schalter, Laden im Web Worker

- **Status:** angenommen
- **Datum:** 08.12.2026
- **Ersetzt:** in ADR-005 den Punkt „Geladen wird das Modell erst beim ersten Klick auf ‚Vorschlag‘“

## Kontext

Mit dem Button „✨ Vorschlag“ (ADR-005) musste man bei jeder Aufgabe klicken und beim ersten Mal auf den Download warten. Das Team wollte die Vorschläge ohne Klick und ohne Wartezeit. Das Modell aber für jeden Besucher sofort zu laden, hieße 150 MB ungefragt herunterladen, auch am Handy und für Nutzer, die die Funktion nie verwenden. Außerdem lief das Modell bisher im selben Thread wie die Oberfläche; ein Vorschlag bei jeder Tipp-Pause hätte das Tippen gebremst.

## Entscheidung

- **Zustimmung zuerst:** Beim ersten Besuch fragt ein Dialog, ob die AI-Vorschläge aktiviert werden sollen (Download-Größe, läuft nur im Browser). Ohne „Ja“ wird nichts geladen. Die Wahl liegt im `localStorage`, weil auch das Modell pro Browser gecacht wird.
- **Schalter statt Button:** Im Formular und auf der Konto-Seite. Einschalten fragt mit demselben Dialog nach.
- **Vorschläge beim Tippen:** nach 500 ms Pause, nur in Felder, die der Nutzer nicht selbst geändert hat; beim Bearbeiten bestehender Aufgaben keine automatischen Vorschläge.
- **Web Worker:** Modell und Nachbarsuche laufen in einem eigenen Thread (`suggestions/worker.ts`).
- **Fristerkennung bleibt unabhängig vom Schalter,** weil sie aus Regeln besteht und nichts herunterlädt.

## Betrachtete Alternativen

- **Immer sofort im Hintergrund laden:** keine Wartezeit, aber ungefragte 150 MB und Konkurrenz mit dem Laden der Liste (NF2). Verworfen.
- **Laden beim Klick ins Titelfeld:** weniger Wartezeit beim ersten Mal, aber trotzdem ungefragt. Verworfen zugunsten der ausdrücklichen Zustimmung.
- **Button behalten:** einfach, aber ein Klick pro Aufgabe widerspricht NF1 (schnell anlegen). Verworfen.
- **Vorschläge erst beim Speichern anwenden:** Werte würden gespeichert, ohne dass der Nutzer sie gesehen hat. Verworfen.

## Konsequenzen

- Wer zustimmt, hat ab dem zweiten Besuch sofort Vorschläge (Modell aus dem Cache). Wer ablehnt, lädt nie etwas herunter.
- Die Oberfläche bleibt beim Laden und Rechnen flüssig.
- Mehr Zustand im Formular (welche Felder vorgeschlagen und welche selbst geändert sind).
- Die Wahl gilt pro Browser, nicht pro Konto. Auf einem neuen Gerät fragt die App erneut; das passt dazu, dass dort auch das Modell neu geladen werden muss.
