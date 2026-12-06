# Pokerrunde – Projektregeln für Claude Code

Private Offline-App (PWA) für Cash-Game-Pokerrunden. Läuft als Homescreen-App auf dem iPhone, gehostet über GitHub Pages (Branch `main`, Ordner `/`). Kein Login, keine Cloud: alle Daten liegen nur auf dem Gerät.

## Sprache und Stil
- Antworten, Texte in der App, Commit-Messages: Deutsch, Schweizer Schreibweise (ss statt ß), metrische Einheiten, Beträge in CHF.
- Sachlich, direkt, strukturiert. Antworten in Stichpunkten, keine Floskeln.
- Bei Unsicherheit nicht raten, sondern nachfragen. Logikfehler oder Widersprüche in einer Anforderung zuerst melden und Optionen zeigen, dann erst umsetzen.
- Nach jeder Änderung eine kurze Zusammenfassung: was geändert wurde, wie getestet, was der Nutzer tun muss (in der App «Nach Update suchen»).

## Git-Ablauf (selbstständig)
- Änderungen auf einem eigenen Branch committen, pushen, Pull Request gegen `main` erstellen und **selbst mergen**, sobald die Pflichtpunkte unten erfüllt sind. Der Nutzer muss nichts übernehmen; GitHub Pages veröffentlicht automatisch aus `main`.
- Nicht mergen, wenn die Syntaxprüfung fehlschlägt, ein Test einen Fehler zeigt oder `main` einen Konflikt hat: dann den Stand melden und nachfragen.
- Vor dem Branch den aktuellen Stand von `main` holen, damit keine Änderung überschrieben wird.
- In der Zusammenfassung den Link zum Pull Request nennen.

## Dateien
| Datei | Inhalt |
|---|---|
| `index.html` | gesamte App: HTML, CSS und JavaScript inline |
| `sw.js` | Service Worker (Offline-Cache) |
| `manifest.json` | PWA-Manifest |
| `icon-192.png`, `icon-512.png` | App-Icons |
| `bildschirm.png` | Screenshot (Referenz), wird von der App nicht verwendet |

## Pflicht bei jeder Änderung
1. `APP_VERSION` in `index.html` erhöhen (aktuell 1.21 → nächste 1.22).
2. `CACHE_NAME` in `sw.js` erhöhen (aktuell `pokerrunde-v22` → `pokerrunde-v23`).
3. Inline-JavaScript auf Syntaxfehler prüfen (Script aus `index.html` extrahieren, `node --check`).
4. Wenn möglich die betroffenen Abläufe im Browser durchspielen (z. B. Playwright mit iPhone-Viewport). Was nicht getestet werden konnte, offen sagen.
5. Nur Dateien ändern, die für die Änderung nötig sind.

## Technische Grundregeln
- Keine externen Abhängigkeiten: kein CDN, keine Webfonts, keine Bibliotheken. Die App muss vollständig offline laufen.
- PDF wird mit dem eigenen Generator erzeugt (`class PdfDoc`, `sessionPdf`, `groupPdfSection`). Nur WinAnsi-Zeichen, Emojis werden im PDF weggelassen.
- CSV: Semikolon als Trenner, BOM (`﻿`) am Anfang.
- Speicher: IndexedDB über `Storage.get/set`, Schlüssel `data` (alle Daten) und `meta` (z. B. letztes Backup). Kein `localStorage`.
- Teilen: `navigator.share({ files: [file] })` **ohne** `title`/`text` (sonst legt iOS eine zusätzliche Textdatei an). Fallback: Download-Link.
- Service Worker: `index.html`/JSON network-first mit `cache: 'no-store'`, Icons cache-first, `skipWaiting()` + `clients.claim()`. Registrierung mit `updateViaCache: 'none'`. Unter «Daten» gibt es «Nach Update suchen».

## Datenmodell (Beträge immer als Ganzzahl in Rappen)
- `D = { members, groups, sessions }`
- Mitglied: `{ id, name, archived? }`
- Gruppe: `{ id, name, memberIds, buyIn, sb, bb, chips: [{ color, name, hex, value, count }] }`
- Abend: `{ id, groupId, start, end, status: 'open'|'closed', noTime?, location?, blinds: { sb, bb }, chips, players: [{ memberId, end, left?, joined?, chipCount? }], events, pauses: [{ from, to }] }`
- `chipCount`: `{ blau: n, rot: n, … }`, nur gesetzt, wenn der Endbetrag per Chipzählung erfasst wurde (zum Wiederherstellen beim Bearbeiten).
- `META.endMode`: `'amt'` oder `'chips'`, zuletzt gewählte Erfassungsart für Endbeträge.
- Ereignisse: `{ id, t, type: 'buyin', memberId, amount }` oder `{ id, t, type: 'allin', memberId, won, opp, bust?, oppBust? }`
- Abwärtskompatibilität ist Pflicht: Alte Backups müssen importierbar bleiben. Neue Felder sind optional und erhalten Standardwerte beim Laden und beim Backup-Import (`groupDefaults`, `normChips`).

## Fachregeln
- Nur Cash Game. Netto = Endbetrag − Summe Buy-ins. Kontrollsumme: Summe Endbeträge = Summe Buy-ins.
- Ausgleich: minimale Überweisungen zwischen Spielern (gilt, wenn Buy-ins nicht bar in eine Kasse bezahlt wurden).
- All-in hat 4 Ausgänge: Gewonnen – Gegner raus / Gewonnen – Gegner noch Chips / Verloren – raus / Verloren – noch Chips.
- Knockout: Wer einen Gegner rauswirft, egal wer All-in ging. Nur mit erfasstem Gegner. Alte verlorene All-ins ohne `bust` zählen als Knockout, alte gewonnene ohne `oppBust` nicht.
- Duelle (Nemesis, Lieblingsopfer, Direktduelle) zählen jedes All-in mit Gegner.
- Glückspilz: beste All-in-Quote **über 50 %**; Pechvogel: schlechteste **unter 50 %**. Mindestens 2 All-ins pro Abend bzw. 5 in der Gruppenstatistik. Bei Gleichstand erhalten alle den Titel.
- Titel des Abends: Haifisch (höchstes Netto), Comeback-König (höchstes Netto mit mind. 1 Rebuy), Bankautomat (meiste Rebuys), Kamikaze (meiste All-ins), Glückspilz, Pechvogel.
- Titel der Gruppenstatistik: Haifisch (höchste Bilanz), Meiste Abende im Plus, Bankautomat (Rebuys/Abend), Kamikaze (All-ins/Abend), Glückspilz, Pechvogel, Knockout-König (meiste Knockouts), Mr. Konstant (kleinste Standardabweichung des Nettos, ab 3 Abenden). Titel erscheinen nur, wenn die Bedingung erfüllt ist; mit Stichtag gelten sie bis und mit Stichtag.
- Pausen: Spielzeit steht still. Dauer, CHF/h, Zeit am Tisch und Zeit bis Rebuy ohne Pausen (`pausedMs`). Wiederöffnen eines Abends zählt die Zwischenzeit als Pause.
- Nachgetragene Abende (`noTime`): keine Zeitwerte, fliessen nicht in Dauer/CHF/h der Statistik ein. Im CSV bleibt «Dauer h» leer.
- Spieler können später dazustossen (`joined`) und früher gehen (`left` + Endbetrag). Beim Dazustossen sind Gruppenmitglieder, alle übrigen aktiven Mitglieder (werden dabei in die Gruppe aufgenommen) oder ein neues Mitglied wählbar.
- Endbeträge (Abschluss und früher Gehen) wahlweise als «Betrag» oder «Chips zählen» (Anzahl je Farbe × Chipwerte des Abends). Wahl wird gemerkt. Ohne Chips nur Betrag. Früher gegangene Spieler behalten beim Abschluss ihren ausbezahlten Betrag.
- Gruppenstatistik mit Stichtag («Statistik bis und mit»). Im PDF umfasst die Gruppenstatistik nur Abende bis und mit dem exportierten Abend.
- PDF-Dateiname: `JJJJMMTT_Gruppenname.pdf` (Datum des Abends).
- Chips: nur die 5 Farben Blau, Rot, Weiss, Grün, Schwarz (`CHIP_COLORS`), jede höchstens einmal pro Gruppe, nach Wert sortiert. Standard: 0.10/0.20/0.50/1.00/2.00 CHF, 10/10/10/6/3 Stück = CHF 20.00. Ein neuer Abend speichert Blinds und Chips als Kopie.
- Neuer Abend: Schritt 1 (Start/Datum, Standort optional, Teilnehmer) → «Weiter» → Schritt 2 (Chipaufteilung pro Spieler und gesamt) → «Starten».
- Backup-Erinnerung erst nach 365 Tagen.

## Bedienung und iOS-Erkenntnisse
- Hilfetexte nicht als Fliesstext, sondern als ⓘ-Knopf (`ib('schlüssel')`, Texte im Objekt `HELP`), der eine kurze Infobox ein- und ausblendet.
- Eingabefelder mindestens 16 px Schrift (sonst zoomt iOS).
- Fokus auf ein Eingabefeld synchron im Tipp-Handler setzen (`focusField`), sonst öffnet iOS die Tastatur nicht.
- Kein Zoom: `maximum-scale=1, user-scalable=no` und `touch-action: manipulation`.
- Statusleiste: `apple-mobile-web-app-status-bar-style` = `default`. `black-translucent` ist seit iOS 26.1 fehlerhaft (weisser Verlauf über dem Titel, Lücke unten in Höhe der Statusleiste). Nicht zurückstellen.
- Kopf- und Fusszeile `position: fixed`, Höhe per JS gemessen (`--hh`, `--fh`) und als Body-Padding gesetzt; die Seite selbst scrollt.
- iOS-Layout lässt sich hier nicht prüfen: Bei Layoutproblemen nach einem Screenshot und der iOS-Version fragen, statt mehrere Korrekturen blind zu stapeln.
- Safari-Tab und Homescreen-App haben getrennte Speicher. Wird die App neu installiert, gehen die Daten verloren: vorher Backup.
