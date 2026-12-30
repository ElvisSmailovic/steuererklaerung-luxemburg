# Steuererklärung Luxemburg 2025 – geführter Assistent (Vordruck 100)

Führt Schritt für Schritt durch die luxemburgische Einkommensteuererklärung 2025: Unterlagen hochladen,
Beträge prüfen, der offizielle Vordruck 100 (und die Anlage 190/210) füllt sich dabei von selbst und lässt sich
am Ende als ausgefülltes PDF speichern.

**Live:** https://steuererklaerung-production.up.railway.app

## So kommen Änderungen ins Programm

1. Datei im Repository ändern und auf den Zweig `main` hochladen (commit + push).
2. Railway baut und startet die neue Version automatisch (rund 1 Minute).
3. Das geöffnete Programm merkt das von selbst (Prüfung alle 30 Sekunden) und lädt die neue Version,
   sobald gerade nichts getippt und nichts ausgelesen wird. Sonst erscheint unten „Neue Programmversion ist da“.

Baut Railway nach einem Push nicht von selbst: in Railway beim Dienst `steuererklaerung` unter Settings → Source prüfen,
ob automatische Deployments eingeschaltet sind („Enable“), und in GitHub unter Settings → Applications → Railway → Configure,
ob die Railway-App Zugriff auf dieses Repository hat. Von Hand auslösen: in Railway Strg+K → „Deploy Latest Commit“.

Die eingegebenen Daten bleiben dabei erhalten. Vor dem ersten Start jeder neuen Version legt das Programm
automatisch eine Sicherung an (⚙ Einstellungen → „Deine Daten“ → Wiederherstellen).

## Als Programm auf dem Desktop

Die Seite ist eine installierbare App: in Edge oder Chrome öffnen → auf der Startseite „Jetzt als Programm installieren“
(oder in der Adressleiste das Symbol „App installieren“). Danach gibt es ein Symbol auf dem Desktop und im Startmenü,
das Programm läuft im eigenen Fenster und startet auch ohne Internet (Offline-Speicher über `public/sw.js`).
Solange der Server erreichbar ist, kommt jede Datei von dort – das installierte Programm bekommt Updates also genauso
von selbst wie der Browser-Tab. Die Angaben sind dieselben wie in dem Browser, mit dem installiert wurde.

### Windows-Programmdatei (.exe)

`desktop/Steuererklärung Luxemburg 2025.exe` ist ein kleiner Starter (Quelltext `desktop/launcher.c`, gebaut mit `desktop/build.sh`).
Er öffnet das Programm in einem eigenen Fenster ohne Adressleiste über den auf Windows vorhandenen Edge (ersatzweise Chrome)
und gibt ihm ein eigenes Datenverzeichnis unter `%LOCALAPPDATA%\Steuererklaerung-Luxemburg`, getrennt vom normalen Browser.
Das Programm selbst kommt von der Live-Adresse und ist dadurch immer aktuell; nach dem ersten Start läuft es auch ohne Internet.
Die .exe muss nur neu gebaut werden, wenn sich die Adresse ändert. `.github/workflows/desktop.yml` führt sie bei jeder Änderung
auf einem echten Windows aus und prüft, dass das Programmfenster startet.

## Wo die Daten liegen

- Alle Angaben liegen **im Browser des Nutzers** (localStorage, Schlüssel `lux-steuer-2025`) – nicht auf dem Server
- **Server-Speicher** (Wunsch des Nutzers, 19.12.2026; `server.js` `/api/…`, `public/js/serversync.js`): Mit dem Schlüssel (Umgebungsvariable `APP_TOKEN`, im Browser einmal eingegeben, localStorage `lux-steuer-server`) liegen Stand und Belegdateien zusätzlich auf dem Server in `DATA_DIR` (Railway-Volume `/data`, Verlauf der letzten 40 Stände in `verlauf/`). `/api/inbox`: Belege und Korrekturen (`*.claude.json`), die Claude im Auftrag des Nutzers ablegt; das Programm liest sie und löscht sie danach. Änderungen am Stand direkt über `PUT /api/state` mit `by: "claude"` und `_hinweis`. Ohne Schlüssel kein Zugriff (401). Der Schlüssel gehört nie ins Repository.
- **Ordner für Claude** (`js/filesync.js`, `FileSync.inbox`): Der Nutzer gibt einmal einen Ordner frei (File System Access API, Handle in IndexedDB `lux-steuer-sync`). Im Unterordner `Claude-Eingang` abgelegte Belege (PDF/Bilder) liest das Programm wie hineingezogene Dateien (Schritt nach Inhalt); Dateien `*.claude.json` mit `{ note, ops: [{ item, set, del }] }` wendet es an (`APP.applyOps`, vorher Sicherung, Hinweis „Von Claude eingetragen“). Jede Datei genau einmal (`S.inboxDone`). Nichts davon geht über den Server.
- Optional zusätzlich in einer **Projektdatei auf dem PC des Nutzers**, die er selbst auswählt (`js/filesync.js`, File System Access API, Handle in IndexedDB `lux-steuer-sync`). Das Programm schreibt jeden Stand dorthin und übernimmt fremde Änderungen an der Datei nach wenigen Sekunden (z. B. von Claude über die Claude-Desktop-App). Wer die Datei bearbeitet, setzt `updated` auf die aktuelle Zeit und kann in `_hinweis` kurz schreiben, was geändert wurde – das Programm zeigt den Hinweis an und entfernt das Feld wieder.
  und nicht in diesem Repository. Der Server liefert nur Programmdateien aus.
- Anderes Gerät / anderer Browser: ⚙ Einstellungen → „Projekt als Datei sichern“ und dort „Projektdatei laden“.
- Mit einem Anthropic-API-Schlüssel (⚙ Einstellungen) gehen hochgeladene Dokumente zum Auslesen direkt vom Browser
  an die Anthropic-API. Der Schlüssel liegt ebenfalls nur im Browser.

## Regeln für Code-Änderungen (damit nie Daten verloren gehen)

- Den Speicher-Schlüssel `lux-steuer-2025` **nie** umbenennen.
- Neue Felder im Datenstand nur **ergänzen** (Standardwert in `defaultState()` in `public/js/side.js`).
- Wird eine vorhandene Struktur umgebaut: in `public/js/side.js` `SCHEMA` um 1 erhöhen und in `MIGRATIONS`
  einen Schritt ergänzen, der alte Stände umwandelt. `migrate()` läuft bei jedem Laden.
- Wird ein Leser besser (Lohnbescheinigung, Sitzungsgelder, Textsuche, Texterkennung): in `public/js/side.js` `READER` um 1 erhöhen.
- **Grundregel für jedes Steuerjahr:** Werte aus der Vorjahreserklärung kommen nicht in die neue Erklärung. Sie bleiben nur als Kontrollliste („aus dem Vorjahr – nicht in der Erklärung“). Ein Vorjahres-Eintrag zählt erst, wenn ein Beleg des neuen Jahres ihn ersetzt, wenn er geändert wird oder wenn der Nutzer „Gilt auch 2025“ wählt (`isRef()` / `effState()` in `side.js`). Feste Angaben (Personen, Anschrift, Kinder, Kauf- und Abschreibungsdaten eines Mietobjekts) werden weiter übernommen, Jahresbeträge nicht. Fehlende Einkünfte halten den Schritt offen, fehlende Abzüge nicht.
- In den langen einzeiligen Anweisungen keine `//`-Kommentare mitten in die Zeile setzen (sie kommentieren den Rest aus) – `/* */` verwenden.
  Dann liest das Programm nach dem Update alle Belege, die bisher nicht vollständig gelesen wurden, von selbst neu
  (die Dateien liegen auf dem Gerät in der IndexedDB `lux-steuer-dateien`; bestätigte oder von Hand geänderte Einträge bleiben unberührt).
- Keine echten Steuerdaten, Belege oder API-Schlüssel ins Repository legen – auch keine echten Beträge als Beispiele in Kommentaren. Testdaten sind erfunden (Haushalt „Muster“).
- Vor dem Hochladen `npm test` laufen lassen.

## Haushalt ohne Vordruck 100 des Vorjahres (seit 29.12.2026)

Liegt nur ein Stapel Belege vor, leitet das Programm den Haushalt selbst her – unabhängig von der Reihenfolge der Dateien:

- **Anlage 190/210 des Vorjahres** (`mapForm190`): Aktennummer, Steuerbüro, beide Eigentümer mit Matrikelnummer. Stehen beide unter „Name des Steuerpflichtigen“, gilt Zusammenveranlagung (als Annahme unter „Prüfen“).
- **Rechnungen Chèque-Service Accueil** (`readCsaInvoice`): Kinder mit Matrikelnummer – auch aus mehreren Rechnungen in einer Datei (`readPagewise` reicht Haushaltsangaben der Seiten weiter).
- **Anschrift** (`learnAddress`): steht in den Belegen unter dem Familiennamen einer Person des Haushalts; häufigster Treffer, nie die Anschrift des Absenders.
- **Nachträgliche Zuordnung** (`resettleHolders`): Wird eine Person erst durch einen späteren Beleg bekannt, werden Belege mit „Inhaber konnte niemandem zugeordnet werden“ aus dem gespeicherten Text neu zugeordnet.
- **Bausparauszug doppelt** (`sameEpargne`): gleiche Kasse und centgleicher Betrag aus einer anderen Datei = derselbe Vertrag, sofern Beginn und Unterzeichner nicht widersprechen; `heal()` bereinigt gespeicherte Stände.
- **Eigenheim**: Kredit mit Zinszuschuss des Staates gilt ohne Rückfrage als Eigenheim-Kredit; fehlt das Jahr der Verfügbarkeit, ist der Schritt offen (`homeYearMissing`) – sonst würde still mit 2.000 € je Person gerechnet.

## Vorjahr und wiederkehrende Belege (Stand 29.12.2026, Leser 23)

- **Mehrere Kredite derselben Bank** mit gleicher Bezeichnung (Hauskredit + Renovierungskredite) bleiben getrennte Vorlagen, solange ihre Restschuld verschieden ist. Jede Zinsbescheinigung findet ihren Kredit über den Anfangssaldo – auch wenn sie **vor** der Erklärung des Vorjahres hochgeladen wurde (`resettleHolders`).
- Aus dem Vordruck 100 des Vorjahres kommen zusätzlich das **Heiratsdatum** (Feld 305) und das **genaue Datum der Verfügbarkeit** der Wohnung (Feld 1051, `dispo`).
- **Abrechnung der Hausverwaltung für den Eigentümer** (`readOwnerStatement`, „Décompte propriétaire“): Miete aus den Monatszeilen, Honorar, Kosten des Eigentümers. Je Einheit eine Abrechnung; dieselbe Datei doppelt oder eine Gesamtaufstellung daneben führt nicht zu doppelten Beträgen. Bricht die Datei mitten in der Tabelle ab, wird nichts übernommen und das gesagt.
- **Monatsabrechnungen der Hausverwaltung** (`readCrgDossier`, „CRG … - Num. Mandat“, ein Blatt je Monat und Einheit): jedes Blatt muss mit seiner Summenzeile aufgehen, sonst wird nichts übernommen. Gemeinsame Regel für alle Verwaltungs-Belege in `rentMerge`: Honorar einer neuen Einheit kommt dazu, das einer schon erfassten Einheit nicht.
- PDF-Dateien werden bis **60 Seiten** gelesen (`PDF_MAX`, vorher 12 – der Rest fiel still weg); längere Dateien bekommen einen Hinweis.
- Ein Leser darf „nichts Neues“ melden (`_final`, leere `items`) – der Beleg gilt dann als gelesen, nicht als unbekannt.

## Oberfläche (Vorgabe 29.12.2026: keine Erklärtexte zum Programm)

- Oben in jedem Schritt: **„Belege hochladen“** und **„Daten & Einstellungen“**. Dort: Projekt sichern/laden, **„Alle Daten und Belege löschen“** (legt vorher eine Sicherung an, löscht auch die gespeicherten Dateien), Server-Speicher, KI-Schlüssel, Installieren, Regeln & Quellen (eingeklappt).
- Im Schritt stehen nur noch: offene Punkte, Ablagefeld, Belege, Angaben. Keine Server-Leiste, keine Installations-Karte, keine Sätze darüber, wie das Programm arbeitet.
- **Ein Beleg je Angabe:** `dropSameFiles` (gleiche Datei unter anderem Namen) und `dropRedundant` (Inhalt steckt schon in anderen Belegen) – siehe Kommentar im Code.

## Regel: nur was fehlt, hält auf (Vorgabe 29.12.2026)

- `hardReview(i)`: Ein Schritt bleibt nur offen bei fehlendem Betrag, zwei möglichen Lesarten, Kredit ohne Zweck/Einzugsjahr oder Wertpapier ohne Sitzstaat. Ein vollständig gelesener Betrag ohne Rechenprobe (Scan, eigene Eingabe) steht unter „Bitte kurz prüfen“.
- **Dividendenliste:** fehlt die ISIN, bestimmt der Firmenname den Sitzstaat (`SEATS`, dazu `S.seats` aus der KI-Nachfrage `researchSeats`); ADR mit US-ISIN zählen nach dem Sitz der Firma (`ADR_SEATS`); fehlt der Bruttobetrag, wird er mit dem Quellensteuersatz des Sitzstaats hochgerechnet (`WHT`). Alles erscheint als Annahme.
- **Lohnbescheinigung:** benannte Befreiungen werden ausgewertet – eigener Beitrag zur Betriebsrente (IDEP, LRCP, „pension“) geht nach Feld 1605 statt zu den Befreiungen; Zinsvergütung des Arbeitgebers (PPPH, BONIF, „bonification“) kürzt automatisch die abziehbaren Eigenheimzinsen (`bonifInt`, `bonifHabit`), außer sie steht schon von Hand als Zuschuss beim Kredit.
- „Alles löschen“ legt vorher eine Sicherung an; „Wiederherstellen“ steht direkt daneben.

## Neu lesen nach einem Update (`autoReread`) – Pflichtprobe vor jeder Veröffentlichung, die `READER` erhöht

- Alle Belege werden neu gelesen, auch rechnerisch geprüfte. **Erst die Einträge des Belegs lösen, dann lesen** – Leser, die nur ergänzen (`rentMerge`), sähen sonst ihren eigenen alten Eintrag.
- Belege, die dasselbe Mietobjekt ergänzen, werden **gemeinsam** neu gelesen (`rereadRentalGroup`): in umgekehrter Reihenfolge lösen, in ursprünglicher Reihenfolge neu anwenden; scheitert einer, bleibt alles unverändert.
- **Probe:** `node tools/probe_neu_lesen.js <Ordner mit Belegen>` baut den Stand auf, stellt zweimal ein Update nach und muss dreimal dieselbe Steuer liefern. Am 29.12.2026 ging ohne diese Probe beim Nutzer die Kaltmiete verloren (Erstattung statt Nachzahlung).

## Beleg neben dem Formular und „Alles herunterladen“ (29.12.2026)

- **Klick auf ein grünes (aus Belegen ausgefülltes) Feld** teilt den Bildschirm: links der Beleg, aus dem der Wert stammt (`showSource`, `vViewer`), rechts das Formular. Herkunft ohne eigene Buchführung: Ein Beleg ist Quelle, wenn das Feld ohne ihn einen anderen Wert hätte (`sourcesOf`); steht der Wert wörtlich in einem Beleg, zählen nur diese. Die Seite mit dem Betrag ist markiert. Felder ohne Beleg öffnen nichts.
- **„Alles herunterladen (ZIP)“** unter „Daten & Einstellungen“: alle gespeicherten Belege (nach Art benannt), die Projektdatei und eine Belegliste (`exportAll`, `zipStore` – ohne Zusatzbibliothek).

## Beleganzeige: welcher Beleg gehört zu welchem Feld (30.12.2026)

Vorgabe: Zu einem Feld erscheint nur der Beleg, aus dem der Wert wirklich stammt – bei einem Sammel-Scan nur dessen Seite.

- **Herkunft** (`sourcesOf` in `side.js`): Zu jedem gespeicherten Wert steht fest, welcher Beleg ihn zuletzt gesetzt hat (`ownersOf`: Eintrag angelegt = `docId`, ergänzt = `patches`). Ein Beleg ist Quelle eines Feldes, wenn das Feld sich ändert, sobald man nur die Werte dieses Belegs leicht verändert (`nudge`: Beträge ± 11–29 Cent je Schlüssel, Texte mit unsichtbarem Zeichen, das im Feld wieder auftauchen muss).
- **Kein Beleg**: Pauschalen, Freibeträge und überschrittene Höchstbeträge ändern sich dabei nicht – das Feld bekommt einen Hinweis statt eines Belegs. Summenfelder (`T.…`) ebenso. Von Hand geänderte Werte (`editedF`) gelten als eigene Angabe.
- **Felder 1001–1004** öffnen rechts die Anlage 190/210; dort hat jedes Feld seinen Beleg (Klick übergibt das Mietobjekt an `showSource`). In der Leiste steht dann „← Zurück zu Feld 1001“: Der Knopf führt an genau dieselbe Stelle im Vordruck 100 (`goTab`, `goBack` in `main.js`; die Lesestelle wird je Reiter gemerkt, auch beim Wechsel über die Reiter).
- **Keine (i)-Knöpfe im Formular** (Vorgabe 30.12.2026): Die Hinweisknöpfe des amtlichen Vordrucks (`push`-Felder) werden nicht mehr gezeichnet.
- **Sammel-Scan** (`docType` „N Belege in einer Datei“): `pagesOfItems` wählt die Seiten, auf denen die Angaben des betroffenen Eintrags stehen (Vertragsnummer, Betrag, Daten). „Ganze Datei zeigen“ blendet den Rest ein.
- **Vorjahr**: Übernommene Werte (Kaufdaten, Abschreibung, Einzugsdatum, Zweck des Kredits) zeigen das Formular des Vorjahres auf der Seite desselben Feldes. Dafür bleibt die Datei des Vorjahres jetzt im Programm (`keepFile` nach dem Lesen); bei älteren Ständen einmal neu hochladen.
- **Fehler bis 29.12.**: Die Belege wurden nacheinander statt einzeln weggelassen – nach dem ersten echten Beleg galt jeder weitere als Quelle. Außerdem blieb der Beleg des vorigen Feldes stehen, wenn das neue Feld keinen hatte.
- **Achtung Namen**: `side.js` ist ein einziger Funktionsbereich. Eine zweite `function findAmount` hat den Beleg-Leser überschrieben (alle Tests ab 2c rot). Vor neuen Hilfsfunktionen: `grep -o "  function [A-Za-z0-9_]*(" public/js/side.js | sort | uniq -d` muss leer sein.
- **Prüfung mit echten Belegen**: jedes automatisch gefüllte Feld anklicken und die gezeigten Belege und Seiten festhalten (223 Felder: 155 im Vordruck 100, 68 in der Anlage). Tests 45d, 46a–46e.
- Der Kontrollwert „Laut Formular“ über dem Formular zeigt bei unverändertem Formular dieselbe Steuer wie links (vorher ohne die Grenze der Anrechnung ausländischer Quellensteuer).

## Neues Steuerjahr – was jedes Jahr zu prüfen ist

Der neue Vordruck allein reicht nicht. Jedes Jahr ändern sich auch Beträge und Feldnummern:

1. Amtliche Vordrucke 100, 190/210 und 180 des neuen Jahres nach `public/assets/` legen, `tools/prep.py` und `tools/fill_rules.py` laufen lassen.
2. **Feldnummern vergleichen**: Die Verwaltung nummeriert um (2025: Anlage 190/210, Felder 441–444 neu belegt). Zuordnung über die Lage der Felder prüfen, nicht über den Feldnamen.
3. **Tabelle `P` in `public/js/engine.js`** gegen die ACD-Seiten prüfen: Tarif, Höchstbeträge (Versicherungen, Bausparen samt Altersgrenze, Altersvorsorge, Kinderbetreuung, Eigenheimzinsen), Pauschalen, Steuerkredite. Bekannt für 2026: Kinderbetreuung/Haushaltshilfe 6.000 € statt 5.400 € (500 € statt 450 € je Monat), geplanter Wegfall der Altersgrenze 40 beim Bausparen.
4. Jahreszahlen im Code (`2025`, Stichtag 1.1.) und den Speicher-Schlüssel je Jahr prüfen – der Stand des Vorjahres darf nicht überschrieben werden.
5. Zeitabhängiges: Abschreibungssatz der Mietwohnung (6 %/4 % → 2 %), Ende der Abschreibung von Einrichtung, Staffel der Eigenheimzinsen nach Einzugsjahr.
6. `npm test`.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `server.js` | Webserver ohne Abhängigkeiten; liefert `public/` aus, `/version.json` = Programmversion |
| `public/index.html`, `public/css/app.css` | Seite und Gestaltung |
| `public/js/engine.js` | Steuerberechnung 2025 (Tarif, Abzüge, Felder des Vordrucks) |
| `public/js/side.js` | Assistent links: Schritte, Upload, Auslesen, Vorjahres-Übernahme, Einstellungen |
| `public/js/form.js`, `public/js/main.js` | Formular-Nachbau rechts, PDF speichern/öffnen/drucken |
| `public/js/pdffill.js` | Schreibt die Werte in das offizielle PDF |
| `public/js/cert160.js` | Liest die Jahres-Lohnbescheinigung (amtliches Modell 160, Staat/CGPO, KeyPaye …) ohne KI: Text-PDF, PDF mit Formular als Bild, ausgefülltes Formular, Scan/Foto – mit Rechenprobe |
| `public/js/update.js` | Versionsprüfung, automatisches Aktualisieren, Sicherungen |
| `public/js/pwa.js`, `public/sw.js`, `public/manifest.webmanifest`, `public/icons/` | Installation als Desktop-Programm, Offline-Start |
| `public/assets/` | Offizielle leere Vordrucke 2025 (ACD), Seitenbilder, Felddefinitionen (`forms-def.js`, erzeugt mit `tools/prep.py`) |
| `public/vendor/` | pdf-lib 1.17.1, pdf.js 3.11.174 |
| `test/run.js`, `test/certs.js` | Regressionstest im Browser (Ablauf, Lohnbescheinigungen in allen Formen, Update ohne Datenverlust, Sicherungen, Server); `certs.js` erzeugt dafür erfundene Bescheinigungen |
| `tools/build_standalone.py` | Baut eine einzelne HTML-Datei für die Nutzung ohne Server |

## Lokal starten und testen

```
npm start                      # http://localhost:3000
npm i --no-save playwright && npx playwright install chromium
npm test
```

## Hosting

Railway-Projekt „Steuererklaerung Luxemburg“, Dienst `steuererklaerung` aus diesem Repository (Zweig `main`), Start mit `npm start`,
Healthcheck `/healthz`. Keine Datenbank, keine Variablen nötig. Jeder Push auf `main` wird automatisch veröffentlicht.

## Ablauf: Alles hochladen · Anhang · Einreichen (30.12.2026)

- **Schritt 1 „Alles hochladen“** (`upload`): eine Ablage für alle Belege. Das Programm ordnet jede Datei selbst dem passenden Schritt zu; die Liste darunter zeigt, wo sie gelandet ist. Der Schritt lässt sich überspringen.
- Der Assistent hat damit 14 Schritte. Alte Stände werden einmal um einen Schritt verschoben (`wiz.up = 1`). **Neue Stände tragen `wiz.up` von Anfang an** (`defaultState`) – sonst würde beim ersten Neuladen noch einmal verschoben.
- **Schritt 13 „Abgeben“**: 1 · Formulare als PDF speichern, 2 · Anhang für die Steuerverwaltung (ZIP), 3 · Einreichen.
  - Das ZIP enthält jeden gespeicherten Beleg einmal, neu benannt: `NN <Teil> - <Belegart> - Feld(er) …` plus `00 Verzeichnis der Anhaenge.txt` (Nummer, Datei, Teil und Seite, Felder, ursprünglicher Name). Dateinamen nur mit A–Z, Ziffern, Leerzeichen, Punkt, Binde- und Unterstrich.
  - Der Teil richtet sich nach den Feldern, die der Beleg bestimmt (`fieldsByDoc`, gleiche Probe wie die Beleganzeige); bei Gleichstand oder ohne Felder nach dem Schritt, in dem er liegt. Vorjahresformulare sind nicht im Anhang.
  - „Datei nur als Anhang“ (`attach: true`): wird gespeichert, aber nie ausgelesen – ändert keine Zahl, hält keinen Schritt offen, wird bei „neu lesen“ übersprungen.
- **Schritt 14 „Bei MyGuichet einreichen“** (`guichet`): Anleitung mit den Schaltflächen aus den Anleitungen von Guichet.lu, zwei Wege für die zweite Unterschrift (eigenes LuxTrust oder Mandatsvertrag, Formular 101). Die amtlichen Anleitungen zeigen den Assistenten, nicht den PDF-Vorgang; der Hinweis darauf steht im Schritt. Jedes Jahr gegen Guichet.lu prüfen.
- Im Formular gibt es keine (i)-Knöpfe mehr. Klick auf 1001–1004 öffnet die Anlage; „← Zurück zu Feld …“ führt an dieselbe Stelle zurück. Der Kopf der Beleganzeige bleibt beim Scrollen stehen.

## Beleg noch einmal hochladen (30.12.2026)

Fehler bis 30.12.2026: Wurde ein Beleg eines Mietobjekts einzeln noch einmal hochgeladen, stimmte das Honorar der Hausverwaltung nicht mehr (die Belege bauen aufeinander auf); ein Kredit verlor seinen von Hand gesetzten Zweck.

- **Unveränderte Datei** (gleiche Prüfsumme, vom jetzigen `READER` vollständig gelesen): wird nicht neu gelesen – Meldung „schon im Programm – nichts geändert“ (`readCurrent`).
- **Neue Fassung unter gleichem Namen:** danach setzt `settleReuploads` das Mietobjekt aus allen seinen Belegen in der ursprünglichen Reihenfolge neu zusammen (`regroupRental` → `rereadRentalGroup`); Handeingaben (`editedF`) bleiben. Liest der neue Beleg dieselben Zahlen, bleibt der alte Eintrag mit Zweck und Handeingaben.
- `detachItems`: ein wiederhergestellter Wert gilt nur dann als Vorjahreswert, wenn ihn kein früherer Beleg dieses Jahres gesetzt hat.
- **Einmalige Berichtigung** bestehender Stände beim Start (`healRentalChains`, Marke `S.fix.chain`): Mietobjekt aus den gespeicherten Belegen neu zusammensetzen; Abweichungen werden berichtigt und oben gemeldet.
- Vertragsnummern einer gemeinsamen Formularzeile (Feld 1503/1508) stehen sortiert – unabhängig von der Reihenfolge der Belege.

## Handeingabe im Formular zählt mit (30.12.2026)

Vorher änderte ein rechts ins Formular getippter Betrag nur das Formularfeld – Rechnung und Assistent blieben gleich.

- `form.js` meldet eine abgeschlossene Eingabe (`onDone`: Feld verlassen, Enter, Auswahl). `main.js` fragt `APP.formInput(kind, feld, wert, mietobjektId)`.
- `formInput` → `reverseOf`: Probe je Angabe des passenden Schritts – Angabe auf einen Prüfwert setzen, steht er danach genau in diesem Feld, gehört das Feld 1:1 zu dieser Angabe. Dann wird der Wert dort eingetragen (`setItemField`, wie eine Handeingabe links: `edited`, `editedF`), das Feld ist wieder automatisch (grün), Hinweis „Übernommen: …“.
- Summen, Anteile und umgerechnete Felder bestehen die Probe nicht: Sie bleiben reine Formular-Eingaben (oranger Rand), bei Beträgen mit Hinweis „Nur im Formular geändert …“.
- Beim Start übernimmt `adoptFormEdits` früher getippte Beträge, wenn die zugehörige Angabe noch leer ist (jeder Wert wird einmal geprüft, `S.fix.formTried`).
- Noch ohne Test in `test/run.js`; geprüft mit dem echten Belegsatz (Anlage 190/210 Feld 371, Vordruck 100 Felder 701, 1403, 1438).

## Gespeichertes PDF: feste Darstellung · Schritte oben · „PDF öffnen“ (30.12.2026)

- **Aussehen der PDFs** (`pdffill.js`, `makeLook`): Der amtliche Vordruck gibt fast keinem Feld eine Schriftgröße vor und formatiert Zahlen per Skript, das nur in Acrobat läuft. Vorher erfand jeder Betrachter die Darstellung selbst (riesige/winzige Schrift, „170960.56“, Ziffern neben den Kästchen). Jetzt schreibt das Programm für jedes Text- und Auswahlfeld eine eigene Darstellung: Helvetica höchstens 9 pt, Zahlen nach dem Formatskript des Feldes (`AFNumber_Format(Nachkommastellen, Trennzeichen)` → „170.960,56“), Kästchenfelder Ziffer für Ziffer mit Trennstrichen, mehrzeilige Felder umbrochen, gedrehte Felder der Anlage 180 (`MK /R 90`). `NeedAppearances` steht auf `false`, gespeichert wird ohne `updateFieldAppearances`. **Die Feldwerte bleiben unverändert** (roh, z. B. `170960.56`) – so liest sie die Verwaltung aus. Gilt für Vordruck 100, Anlage 190/210 und Anlage 180.
- Geprüft mit zwei Betrachtern (poppler, pdf.js). Firefox zeigt bearbeitbare Felder in seinem eigenen Eingabemodus – dort stehen Zahlen weiter roh.
- **Schritte oben** (`#topbar`, `#steps`): eine Zeile über die ganze Breite, von links nach rechts; unter 980 px Breite zwei Reihen.
- **„PDF öffnen“** (`fbView`, `viewPdf`) zeigt das Formular des offenen Reiters als ausgefülltes PDF in einem neuen Fenster. Das frühere „PDF öffnen“ (fremdes PDF ins Formular übernehmen) heißt **„PDF einlesen“** (`fbOpen`).
- Die Knopfleiste wird nur neu gezeichnet, wenn sich ihr Inhalt ändert, und nie, während die Maustaste auf ihr gedrückt ist – sonst ging der Klick verloren, wenn vorher ein Formularfeld aktiv war.

## Einreichen bei MyGuichet – was am 30.12.2026 feststand

**Regel von Elvis (30.12.2026):** Das Programm erzeugt die Dateien direkt so, wie die Stelle sie annimmt, bei der sie hochgeladen werden. Die angebundene KI soll immer selbst nachschlagen, welche Dateien wo und in welchem Format hochgeladen werden können, und danach automatisch die richtigen Dokumente erstellen. (Stand: Das Nachschlagen durch die KI ist noch nicht gebaut; die Vorgaben von MyGuichet stehen hier von Hand.)

- **Richtiger Vorgang:** `https://redirect.myguichet.lu/procedure/init/?serviceType=ACD_FORM100_2025&xlang=de` („Einkommensteuererklärung für das Jahr 2025 – Vordruck 100 (Einreichung im PDF-Format)“, so auf Guichet.lu verlinkt). `ACD_F100_2025` ist der Assistent, der alles neu abfragt. Im Katalog von MyGuichet heißen die Einträge anders als auf Guichet.lu und es gibt je Jahr einen – deshalb den Link nehmen, nicht suchen.
- **Im Vorgang:** Das Hauptformular (leerer Vordruck, „Zu ergänzen und zu unterzeichnen“) wird durch das gespeicherte `Vordruck100_2025_….pdf` ersetzt; unter „Anlage“ kommen Anlage 190/210, Anlage 180 und die Belege. Unterschrieben wird das Hauptformular.
- **Erfahrung:** Ein PDF aus der Programmversion vor der festen Darstellung wurde beim Ersetzen mit Fehler abgelehnt (Wortlaut nicht festgehalten); das PDF aus Version 3c7f98b2 (feste Darstellung, neu geschriebene Datei) wurde angenommen.
- **Zweig `anhaengen-speichern`:** Entwurf, der wie Adobe Reader speichert (Eintragungen an die unveränderten Bytes des amtlichen Vordrucks anhängen, Signatur für Nutzungsrechte `/Perms /UR3` bleibt unberührt). 160 Tests, `qpdf --check` ohne Fehler – aber nicht gegen MyGuichet getestet. Erst nach einem erfolgreichen Probe-Upload übernehmen.

- **Vorgaben für Anlagen (am 30.12.2026 im Vorgang gesehen):** höchstens **20 Anlagen**, jede Datei **unter 15 MB**; im Hochladefenster eine Datei nach der anderen. Deshalb gibt Schritt 13 die Belege als PDF aus (`attachmentsPdf`, Knopf „Belege für MyGuichet (PDF)“): Verzeichnis vorn, Belege dahinter, je Teil höchstens ~11,5 MB an Belegen (`PORTAL`), bei Bedarf „Teil 1 von n“. Das ZIP mit den Einzeldateien bleibt zum Ablegen. Ob MyGuichet ZIP-Dateien annimmt, ist nicht geklärt.

- **Mandatsvertrag (Vordruck 101) im Programm (30.12.2026):** `public/assets/101d-2023.pdf` (die Steuerverwaltung bietet nur die Fassung 2023 an). Schritt 13 zeigt bei Zusammenveranlagung den Kasten „Vollmacht für die zweite Unterschrift“ (`mandatBox`): Auswahl, wer einreicht (`S.mandatBy`), Knopf „Mandatsvertrag öffnen und drucken“ (`openMandat` → `mandatPdf` → `mandatValues`). Ausgefüllt wird ohne KI aus den vorhandenen Angaben: Mandant = die Person, die nicht einreicht; Bevollmächtigter = die Person, die einreicht; Kennnummer, Aktennummer, Anschrift, Steuerjahr, Ort und heutiges Datum. Grund: Der PDF-Vorgang von MyGuichet nimmt nur eine elektronische Unterschrift und kann den Vorgang nicht an den Partner weitergeben (Menü am Hauptformular: nur „Ersetzen“, „Herunterladen“, „Bearbeiten“). Ob die Verwaltung das Mandat im PDF-Vorgang verlangt, ist amtlich nirgends beschrieben.
