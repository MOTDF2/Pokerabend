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
| `tests/` | Browser-Tests (Playwright) und `run.sh`, werden von der App nicht verwendet |

## Pflicht bei jeder Änderung
1. `APP_VERSION` in `index.html` erhöhen: ganze Zahl, gleich wie die Nummer im Cache-Namen (aktuell 36 → nächste 37).
2. `CACHE_NAME` in `sw.js` erhöhen (aktuell `pokerrunde-v36` → `pokerrunde-v37`).
3. `bash tests/run.sh` ausführen: prüft die Syntax des Inline-JavaScripts (`node --check`) und lässt alle Browser-Tests laufen. Alle müssen «ok» sein.
4. Neue oder geänderte Abläufe im Browser durchspielen und dafür einen Test in `tests/` ergänzen oder anpassen. Was nicht getestet werden konnte, offen sagen.
   - Ein Test ist eine Datei `tests/NN_name.js` (Playwright, iPhone 13, lädt `index.html` per `file://`), erste Zeile `// Test: …`, und gibt am Ende `Fehler: []` aus (Seitenfehler und eigene Prüfungen). Ausgabeordner (Screenshots, PDFs) als 1. Argument.
   - Playwright und Chromium sind in der Cloud-Umgebung vorinstalliert; nicht neu installieren.
   - Nur Änderungen an `tests/` oder `CLAUDE.md`: Version und Cache-Name bleiben, weil die App sich nicht ändert.
5. Nur Dateien ändern, die für die Änderung nötig sind.

## Technische Grundregeln
- Keine externen Abhängigkeiten: kein CDN, keine Webfonts, keine Bibliotheken. Die App muss vollständig offline laufen.
- PDF wird mit dem eigenen Generator erzeugt (`class PdfDoc`, `sessionPdf`, `groupPdfSection`). Nur WinAnsi-Zeichen, Emojis werden im PDF weggelassen.
- CSV: Semikolon als Trenner, BOM (`﻿`) am Anfang.
- Speicher: IndexedDB über `Storage.get/set`, Schlüssel `data` (alle Daten) und `meta` (z. B. letztes Backup). Kein `localStorage`. Gespeichert wird erst nach erfolgreichem Laden (`LOADED`); bei Lesefehlern erscheint `loadView`, nichts wird überschrieben. Backup-Import: zuerst `checkBackup`, dann speichern, dann übernehmen.
- Teilen: `navigator.share({ files: [file] })` **ohne** `title`/`text` (sonst legt iOS eine zusätzliche Textdatei an). Fallback: Download-Link.
- Service Worker: `index.html`/JSON network-first mit `cache: 'no-store'`, nach 4 s ohne Antwort (`NET_WAIT`) die gespeicherte Version, Icons cache-first, `skipWaiting()` + `clients.claim()`. Anfragen mit `?v=` (Update-Prüfung) laufen am Service Worker vorbei. Registrierung mit `updateViaCache: 'none'`. Unter «Daten» gibt es «Nach Update suchen».

## Datenmodell (Beträge immer als Ganzzahl in Rappen)
- `D = { members, groups, sessions }`
- Mitglied: `{ id, name, archived? }`
- Gruppe: `{ id, name, memberIds, buyIn, sb, bb, chips: [{ color, name, hex, value, count }] }`
- Abend: `{ id, groupId, start, end, status: 'open'|'closed', mode?, noTime?, location?, blinds: { sb, bb }, chips, tour?, players: [{ memberId, end, left?, joined?, chipCount?, out?, place? }], events, pauses: [{ from, to }] }`
- Turnier: `mode: 'turnier'` (fehlt = Cash Game). Gruppe hat `tour = { on, fee, chips, levels: [{ sb, bb, min }], ante: { on, type: 'bb'|'all', from }, rebuy: { on, until, max }, payout: { mode: 'auto'|'fix', fix: [%] }, ko, breaks: { on, after: [Level], min }, timer: { on, sound, warn, wake }, addon: { on, fee, chips, at }, bounty: { on, amt, type: 'fix'|'pko', auto }, colorUp, tables: { on, seats } }` (Standardwerte über `tourDefaults`). Abend hat eine Kopie ohne `on`, dazu `level` (Index) und `clock: { t, brk }` (Start des laufenden Abschnitts, `brk` = Pausen-Level) `cu: [Farben]` (Color-up erledigt), `tbls: [Tischnummern]` (offene Tische) und `final?` (Finaltisch gebildet). Turnier-Kopien in Abenden werden beim Laden und Import mit `tourNorm`/`normSessions` ergänzt. Turnierchips in Punkten, nicht Rappen. Spieler: `out` = Zeitpunkt Ausscheiden, `place` = Schlussplatz, `bounty` = gewonnene Bounties in Rappen (in `end` enthalten; Preisgeld = `end − bounty`, in `sessStats` als `prize`), `tbl`/`seat` = Tisch und Sitz.
- `chipCount`: `{ blau: n, rot: n, … }`, nur gesetzt, wenn der Endbetrag per Chipzählung erfasst wurde (zum Wiederherstellen beim Bearbeiten).
- `endDraft` (Abend, optional): angefangene Endbeträge am offenen Abend (`keepDraft`), beim Abschluss gelöscht. `clock.add`: Korrektur in ms durch −1/+1 min, nur für den laufenden Abschnitt.
- `META.endMode`: `'amt'` oder `'chips'`, zuletzt gewählte Erfassungsart für Endbeträge.
- Ereignisse: `{ id, t, type: 'buyin', memberId, amount }` oder `{ id, t, type: 'allin', memberId, won, opp, bust?, oppBust?, nocall? }`, im Turnier zusätzlich `{ type: 'bust', memberId, by? }` `{ type: 'level', lv }` und `{ type: 'break', lv, min }` (Pause nach Level lv+1), `{ type: 'addon', memberId, amount }` (zählt zum Einsatz, nicht als Rebuy), `{ type: 'tables', txt }` (Platzwechsel, Tisch aufgelöst, Finaltisch)
- Abwärtskompatibilität ist Pflicht: Alte Backups müssen importierbar bleiben. Neue Felder sind optional und erhalten Standardwerte beim Laden und beim Backup-Import (`groupDefaults`, `normChips`).

## Fachregeln
- Cash Game und Turnier. Netto = Endbetrag − Summe Buy-ins (im Turnier: Preisgeld − Einsätze). Kontrollsumme: Summe Endbeträge = Summe Buy-ins.
- Ausgleich: minimale Überweisungen zwischen Spielern (`settleTx`, exakt bis 14 Spieler ohne genau passende Paare, darüber Näherung) (gilt, wenn Buy-ins nicht bar in eine Kasse bezahlt wurden).
- All-in hat 5 Ausgänge: Gewonnen – Gegner raus / Gewonnen – Gegner noch Chips / Verloren – raus / Verloren – noch Chips / Niemand geht mit (`nocall: true`, ohne Gegner).
- «Niemand geht mit» zählt zur Anzahl All-ins (`allins`, `allinNo`) und für Kamikaze, nicht für Quote, Glückspilz, Pechvogel, Duelle, Knockouts. Quote = `allinWins / called(p)`. Alte gewonnene All-ins ohne Gegner und ohne Feld `nocall` werden in `normSessions` beim Laden und Import zu `nocall: true`; neue gewonnene speichern immer `nocall` (false = Gegner nur nicht erfasst).
- Knockout: Wer einen Gegner rauswirft, egal wer All-in ging. Nur mit erfasstem Gegner. Alte verlorene All-ins ohne `bust` zählen als Knockout, alte gewonnene ohne `oppBust` nicht.
- Duelle (Nemesis, Lieblingsopfer, Direktduelle) zählen jedes All-in mit Gegner.
- Glückspilz: beste All-in-Quote **über 50 %**; Pechvogel: schlechteste **unter 50 %**. Mindestens 2 All-ins mit Mitgeher pro Abend bzw. 5 in der Gruppenstatistik. Bei Gleichstand erhalten alle den Titel.
- Titel des Abends: Haifisch (höchstes Netto), Comeback-König (höchstes Netto mit mind. 1 Rebuy), Bankautomat (meiste Rebuys), Kamikaze (meiste All-ins), Glückspilz, Pechvogel.
- Titel der Gruppenstatistik: Haifisch (höchste Bilanz), Meiste Abende im Plus, Bankautomat (Rebuys/Abend), Kamikaze (All-ins/Abend), Glückspilz, Pechvogel, Knockout-König (meiste Knockouts), Mr. Konstant (kleinste Standardabweichung des Nettos, ab 3 Abenden). Titel erscheinen nur, wenn die Bedingung erfüllt ist; mit Stichtag gelten sie bis und mit Stichtag.
- Pausen: Spielzeit steht still. Dauer, CHF/h, Zeit am Tisch und Zeit bis Rebuy ohne Pausen (`pausedMs`). Wiederöffnen eines Abends zählt die Zwischenzeit als Pause.
- Nachgetragene Abende (`noTime`): keine Zeitwerte, fliessen nicht in Dauer/CHF/h der Statistik ein. Im CSV bleibt «Dauer h» leer.
- Spieler können später dazustossen (`joined`) und früher gehen (`left` + Endbetrag). Beim Dazustossen sind Gruppenmitglieder, alle übrigen aktiven Mitglieder (werden dabei in die Gruppe aufgenommen) oder ein neues Mitglied wählbar.
- Endbeträge (Abschluss und früher Gehen) wahlweise als «Betrag» oder «Chips zählen» (Anzahl je Farbe × Chipwerte des Abends). Wahl wird gemerkt. Ohne Chips nur Betrag. Früher gegangene Spieler behalten beim Abschluss ihren ausbezahlten Betrag.
- Gruppenstatistik mit Stichtag («Statistik bis und mit»). Im PDF eines Abends umfasst die Gruppenstatistik nur Abende bis und mit dem exportierten Abend.
- Gruppenstatistik als eigenes PDF (`groupPdf` → `groupPdfSection(d, g, until, kind, own)`), mit aktuellem Filter und Stichtag; Dateiname `Statistik_Gruppe[_Cash|_Turniere]_JJJJMMTT.pdf` (Datum des letzten enthaltenen Abends).
- Spielerkarte aus einer Gruppe geöffnet (Mitglieder-Tab oder Statistik der Gruppe): `lock`, nur Abende dieser Gruppe, ohne Gruppenwahl; Export ebenfalls nur diese Gruppe. Aus dem Haupttab «Mitglieder»: alle Gruppen mit Gruppenwahl.
- PDF-Dateiname: `JJJJMMTT_Gruppenname.pdf` (Datum des Abends).
- Chips: nur die 5 Farben Blau, Rot, Weiss, Grün, Schwarz (`CHIP_COLORS`), jede höchstens einmal pro Gruppe, nach Wert sortiert. Standard: 0.10/0.20/0.50/1.00/2.00 CHF, 10/10/10/6/3 Stück = CHF 20.00. Ein neuer Abend speichert Blinds und Chips als Kopie.
- Neuer Abend: Schritt 1 (Start/Datum, Standort optional, Teilnehmer) → «Weiter» → Schritt 2 (Chipaufteilung pro Spieler und gesamt) → «Starten».
- Mitgliederstatistik (Spielerkarte) als Bild (`playerImage`) oder PDF (`playerPdf`) exportierbar; Daten aus `playerReport`, Dateiname `Statistik_Name_Gruppe_JJJJMMTT`.
- «Bildschirm während eines Abends aktiv lassen» unter «Daten» (`META.wake`, Standard aus, im Backup unter `settings`): Wake Lock, solange ein laufender, nicht nachgetragener Abend geöffnet ist (`nightWake`). Die Turnier-Einstellung `timer.wake` gilt unabhängig davon.
- Backup-Erinnerung unter «Daten» wählbar: 30/60/90/180/365 Tage oder keine (0), Standard 90 (`META.backupDays`, wird im Backup unter `settings` mitgesichert).

## Turnier (Etappen 1 bis 4 umgesetzt)
- Einschalten pro Gruppe unter Einstell. → «Turniermodus». Beim neuen Abend dann Wahl Cash Game / Turnier. Alle Turnier-Einstellungen sind auch im laufenden Turnier änderbar (wirkt nur auf dieses Turnier).
- Standard: Einsatz CHF 20, Startstack 10'000 Punkte, 12 Levels à 20 min, Big-Blind-Ante ab Level 4, Rebuys bis Ende Level 4 (unbegrenzt), Auszahlung automatisch, Knockouts erfassen.
- Ante: `bb` = Big-Blind-Ante (BB zahlt für alle, Höhe = BB), `all` = klassisch (jeder, rund 1/8 BB).
- Auszahlung automatisch: bis 5 Spieler 100 %, 6–8: 65/35, 9–15: 50/30/20, ab 16: 45/27/17/11. Beträge auf ganze Franken, Rest an Platz 1. Preispool = Summe Einsätze inkl. Rebuys.
- «Raus» setzt `out` und optional, wer rausgeworfen hat (zählt als Knockout). Bleibt 1 Spieler übrig → «Turnier abschliessen»: Plätze nach Ausscheide-Reihenfolge, Endbetrag = Preisgeld.
- Level manuell mit ‹ ›, jeder Wechsel als `level`-Ereignis. Nach Ende der Rebuy-Phase kein Rebuy mehr (Ausnahme: ⋯ → «Einsatz buchen und zurück ins Turnier» mit Rückfrage). Im Turnier sind nur künftige Levels löschbar.
- «Doch nicht raus» nach einem All-in: das All-in bleibt, zählt aber als «noch Chips». Rebuy im Verlauf gelöscht: Spieler ist wieder raus. Am abgeschlossenen Turnier ist der Verlauf gesperrt (zuerst wieder öffnen).
- Blind-Timer (Standard ein): Restzeit pro Level, schaltet automatisch weiter (auch rückwirkend, wenn die App im Hintergrund war). ⏸ nutzt die normalen Pausen (`pauses`), Timer steht still. −1/+1 min, ↺ Neustart, ⛶ Grossanzeige (`#big`, Klasse `bigview`; `.big` ist schon für grosse Knöpfe belegt) mit Chips und Punktwerten ohne bereits ersetzte (`cu`) sowie Color-up- und Tisch-Hinweisen (`bigTips`). Pausen unter 1 min werden nicht gespeichert; dann wird `clock.t` um die Pausendauer verschoben, sonst springt der Timer.
- Pausen-Levels: Standard nach Level 4 und 8, je 10 min. ‹ in der Pause startet das Level davor neu, › beginnt das nächste Level.
- Ton per Web Audio (Freigabe bei jeder Berührung, `audioUnlock`), Warnung 1 min vor Levelende, Bildschirm wach per Screen Wake Lock. Beides nur, solange die App im Vordergrund ist; auf dem iPhone ungeprüft.
- Nachgetragene Turniere (`noTime`) und Timer aus: kein Timer, Level nur manuell.
- Add-on (Standard aus): Preis CHF 20, 10'000 Punkte, während Level 4 und der Pause danach; einmal pro Spieler, nur wer noch drin ist. Fliesst in den Preispool.
- Bounty (Standard aus): Teil jedes Einsatzes/Rebuys (Standard `auto`: 1/4 des Einsatzes, auf 5 Rappen gerundet, folgt dem Einsatz; sonst eigener Betrag `amt`, kleiner als der Einsatz; Wert immer über `bAmt`). Alte Daten ohne `auto`: auto, wenn `amt` = 1/4 des Einsatzes. Art wählbar: Fix (ganzes Kopfgeld an den Rauswerfer) oder PKO (Hälfte bar, Hälfte aufs eigene Kopfgeld; Rebuy startet wieder beim Start-Bounty). Berechnung in `bountyCalc` in der Reihenfolge der Erfassung (nicht nach Uhrzeit). Der Sieger erhält sein eigenes Kopfgeld. Betrag im laufenden Turnier geändert: vor dem ersten Ausscheiden für alle Einsätze, danach nur für neue (`keepBounty` hält den alten Betrag als `bty` am Buy-in-Ereignis fest, Betrag je Einsatz über `buyBounty`). Ein/Aus und Art wirken rückwirkend, mit Rückfrage. Bounties ohne erfassten Rauswerfer gehen in den Preispool. Preispool für Plätze = Summe Einsätze − ausbezahlte Bounties.
- Color-up-Hinweis (Standard ein): kleinste Chips, wenn ab dem aktuellen Level (in der Pause: ab dem nächsten) alle Blinds und Antes ein Vielfaches des nächstgrösseren Chips sind. «Erledigt» blendet ihn aus.
- Titel des Turniers zusätzlich: Knockout-König, Bubble. Gruppentitel: Turnier-König (meiste Siege), Geldmaschine (beste ITM-Quote ab 3 Turnieren), Bubble-König. Rekord: Höchste Auszahlung in einem Turnier. ITM und Bubble zählen nach Preisgeld ohne Bounty.
- Statistik mit Filter Alle / Cash Game / Turniere, Turniertabelle (Siege, ITM, Bubble, Ø Platz). CHF/h und Zeitwerte ohne Turniere.
- Tische (Standard ein, 9 Plätze pro Tisch, 2–10 einstellbar): Plätze werden schon in Schritt 2 «Weiter» ausgelost und angezeigt (`seatDraw`, «Plätze neu auslosen»), «Starten» übernimmt genau diese Einteilung (`applyDraw`); bei mehr Spielern als Plätzen auf möglichst wenige, gleich grosse Tische verteilt. Eine Person erfasst für alle Tische, die Liste ist nach Tisch und Sitz gruppiert.
- Fehlende oder doppelte Plätze (Dazustossen, Rebuy, alte Daten) vergibt `fixSeats` automatisch am Tisch mit den wenigsten Spielern; sind alle voll, entsteht ein neuer Tisch.
- `tableAdvice` schlägt vor, Reihenfolge: Finaltisch (alle haben an einem Tisch Platz, Plätze neu auslosen) → Tisch auflösen (kleinster Tisch, Spieler auf freie Plätze) → Ausgleichen (Differenz ≥ 2; `balancePairs` ermittelt alle nötigen Wechsel auf einmal, bis höchstens 1 Spieler Unterschied; pro Quelltisch wählbar, wer wechselt). Gespeichert wird erst nach «Übernehmen».
- Bei mehreren Tischen zeigen «Raus» und «All-in» als Gegner nur Spieler am selben Tisch (`sameTable`).
- Unter ⋯: Sitzplan mit «Plätze neu auslosen»; pro Spieler «Platz wechseln». Nachgetragene Turniere ohne Tische.

## Wiki und Pokerschule
- Tab «Wiki» (Ansichten `wiki`, `wikiPage`), Inhalte im Array `WIKI` (`grp`: Nachschlagen / Pokerschule, `id`, `icon`, `title`, `sub`, `html()`), Spielkarten mit `cardsHtml('As Kh …')` (T = 10), Starthand-Raster `handGrid` (Stufen in `TIER`).
- Übung «Wer gewinnt?» (`quizNew`, `quizHtml`): zufällige Hände, Bewertung mit `best7`/`score5`/`handName`. Zähler nur bis zum Neustart, nichts wird gespeichert.

## Bedienung und iOS-Erkenntnisse
- Hilfetexte nicht als Fliesstext, sondern als ⓘ-Knopf (`ib('schlüssel')`, Texte im Objekt `HELP`), der eine kurze Infobox ein- und ausblendet.
- Eingabefelder mindestens 16 px Schrift (sonst zoomt iOS).
- Fokus auf ein Eingabefeld synchron im Tipp-Handler setzen (`focusField`), sonst öffnet iOS die Tastatur nicht.
- Kein Zoom: `maximum-scale=1, user-scalable=no` und `touch-action: manipulation`.
- Statusleiste: `apple-mobile-web-app-status-bar-style` = `default`. `black-translucent` ist seit iOS 26.1 fehlerhaft (weisser Verlauf über dem Titel, Lücke unten in Höhe der Statusleiste). Nicht zurückstellen.
- Kopf- und Fusszeile `position: fixed`, Höhe per JS gemessen (`--hh`, `--fh`) und als Body-Padding gesetzt; die Seite selbst scrollt.
- iOS-Layout lässt sich hier nicht prüfen: Bei Layoutproblemen nach einem Screenshot und der iOS-Version fragen, statt mehrere Korrekturen blind zu stapeln.
- Safari-Tab und Homescreen-App haben getrennte Speicher. Wird die App neu installiert, gehen die Daten verloren: vorher Backup.
