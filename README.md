# HaTo Apps

Kleine Web-Apps für unsere private Projekt- und Aufgabenplanung.
Sie laufen über GitHub Pages im Browser, am Laptop und am Handy.

## Apps

| App | Gedacht für | Adresse |
|---|---|---|
| Kommandozentrale | Laptop | `/kommandozentrale/` (in Arbeit) |
| Erfassen | Handy | `/erfassen/` (in Arbeit) |

Startseite: https://menges-family.github.io/apps/

## Wichtig

- Dieses Repo enthält **nur Programmcode**, keine Daten.
- Die Daten liegen in einem privaten Repo. Die Apps zeigen nur etwas an,
  wenn man sich mit einem eigenen persönlichen Zugangsschlüssel anmeldet.
- Hier werden niemals Schlüssel, Passwörter oder persönliche Daten abgelegt.

## Aufbau

- `index.html` – Startseite mit Kacheln
- `shared/` – gemeinsamer Teil (Anmeldung, Dateizugriff)
- `kommandozentrale/`, `erfassen/` – je eine App pro Ordner

Eine neue App = ein neuer Ordner und eine neue Kachel auf der Startseite.
