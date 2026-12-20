# Gestaltung der HaTo Apps

Alle HaTo Apps sehen gleich aus und bedienen sich gleich. Grundlage ist das gemeinsame Paket in `shared/`:

| Datei | Inhalt |
|---|---|
| `shared/hato.css` | Farben, Maße und Bausteine (Kopfleiste, Knöpfe, Segmente, Listen, Reiter, Dialog, Hinweis, Kacheln) |
| `shared/hato.js` | Anmeldung mit persönlichem Schlüssel, Dateizugriff auf das private Repo, Auswertung der Backlogs, Schnee |
| `shared/logos/<app>.svg`, `<app>-180/192/512.png` | Logo je App (SVG für Kopfleiste und Browser, PNG ohne Rundung für den Home-Bildschirm) |

Stand: 19.12.2026 · Version 1.0

## So beginnt jede neue App

```html
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#185FA5">
<link rel="apple-touch-icon" href="../shared/logos/<app>-180.png">
<link rel="stylesheet" href="../shared/hato.css">
<title>HaTo …</title>
<style>/* nur Besonderheiten dieser App, Farben immer über var(--c-…) */</style>
</head>
<body>
<canvas id="snow" aria-hidden="true"></canvas>
<header class="h-header">
  <img class="h-logo" src="../shared/logos/<app>.svg" alt="">
  <div class="h-title"><h1>HaTo …</h1><p>Unterzeile</p></div>
  <button class="h-icon" id="btn-snow" aria-label="Schnee" aria-pressed="true">❄</button>
</header>
…
<script src="../shared/hato.js"></script>
<script>HATO.snow(document.getElementById('snow'),document.getElementById('btn-snow'))</script>
</body>
</html>
```

Neue App = neuer Ordner in `apps/` und eine neue Kachel (`h-tile`) auf der Startseite `index.html`.

## Regeln

- **Farben nur über Variablen** (`--c-primary`, `--c-accent`, `--c-ink` …), nie feste Farbwerte in einer App. Hell und dunkel stellen sich dann von selbst ein.
- **Hauptfarbe Blau `#185FA5`** für Knöpfe, gewählte Segmente und das Logo. Gelb-Braun (`--c-warn`) nur für Überfälliges und Hinweise wie „Testphase“.
- **Hintergrund mit blauem Verlauf** (`--page`), Karten und Listen weiß bzw. nachtblau darauf.
- **Schnee** im Winter, immer mit Knopf ❄ abschaltbar; aus bei „Bewegung reduzieren“.
- **Handy zuerst:** Bedienung unten im Daumenbereich (Eingabe, Reiter), Tippflächen mindestens 44 px (`--tap`), Abstand zum Rand mindestens 20 px (`--sx`).
- **Schrift:** Systemschrift, Text 15–16 px, Nebentext 12–13 px in `--c-muted`.
- **Sprache:** Deutsch, kurze Sätze, Verben auf Knöpfen („Erfassen“, „Erledigt“, „Rückgängig“).
- **Rückmeldung:** Nach jeder Änderung ein Hinweis unten (`h-toast`), wenn möglich mit „Rückgängig“. Fehler in einfachen Worten mit dem, was zu tun ist.
- **Nicht in Suchmaschinen:** jede Seite hat `<meta name="robots" content="noindex, nofollow, noarchive">` im Kopf.
- **Keine Daten im Repo `apps`:** keine Schlüssel, keine Aufgaben, keine Namen außer im Code. Daten nur im privaten Repo `hato-projekte`.

## Bausteine

| Klasse | Wofür |
|---|---|
| `h-header`, `h-logo`, `h-title` | Kopfleiste mit Logo und Titel |
| `h-icon` | runder Symbolknopf (❄, ↻); `aria-pressed="true"` = an |
| `h-pill` | Pille, z. B. Name der Person |
| `h-btn`, `h-btn--block`, `h-btn--quiet` | Knopf, volle Breite, zurückhaltend |
| `h-seg` | Auswahl in Segmenten (Buttons mit `aria-pressed`) |
| `h-note`, `h-note--warn` | Hinweisband (blau bzw. gelb-braun) |
| `h-card`, `h-list`, `h-section` | Karte, Liste mit Trennlinien, Abschnittsüberschrift |
| `h-input` | Eingabefeld |
| `h-tabs`, `h-badge` | Reiter unten (Handy), Zahl am Reiter |
| `h-toast` | Hinweis unten mit „Rückgängig“ |
| `h-overlay`, `h-dialog` | Dialog |
| `h-tiles`, `h-tile`, `h-tag` | Kacheln der Startseite |

## Logos

Gleiche Form und Strichstärke für alle Apps: abgerundetes Quadrat (Radius 112 von 512), weißes Motiv mit einem hellen Akzent, Hintergrund in der Hauptfarbe der App.

| App | Motiv | Farbe |
|---|---|---|
| HaTo Apps (Startseite) | zwei Ringe mit Herz – Hannah und Tobias | Blau #185FA5 |
| Erfassen | Notizzettel mit Plus | Blau #185FA5 |
| Kommandozentrale | Kompass | Dunkelblau #0C447C |
| HaTo Kochbuch | dampfender Topf mit Blatt | Terrakotta #B5583A |
| HaTo Haushalt | Haus mit Haken und Glitzer | Petrol #1F7A8C |

Neue App = neues Logo im gleichen Stil; in der Kopfleiste `<img class="h-logo" src="../shared/logos/<app>.svg" alt="">`, als `apple-touch-icon` die PNG-Datei mit 180 px.

## Eigene Farben (Thema)

Eine App darf ein eigenes Farbthema haben, wenn es festgelegt ist (z. B. HaTo Kochbuch: warm, Terrakotta und Salbeigrün). Dafür überschreibt sie in ihrem `<style>` nur die Variablen `--c-…` und `--page`; Bausteine, Abstände, Bedienung und Schnee bleiben gleich.

## Kommandozentrale

Die Web-Kommandozentrale nimmt ihre Farben ebenfalls aus `shared/hato.css` (Zuordnung im Bauskript `tools/build_kz_web.py`). Die Datei `HaTo_Kommandozentrale.html` im OneDrive-Ordner hat dieselben Farben fest eingebaut, bis sie mit der Umstellung entfällt.

## Ändern

Farben oder Maße ändern = nur `shared/hato.css` anpassen und hochladen; alle Apps übernehmen es beim nächsten Öffnen. Größere Änderungen am Aussehen vorher im Konzept CPT-003 festhalten.
