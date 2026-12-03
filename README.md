# R lernen für Data Analytics

Lern-App für den HWZ-Kurs **Data Analytics** (BDA-A25). Theorie, Beispiele und Übungen zu den sieben Kursblöcken. Der R-Code läuft direkt im Browser mit [webR](https://docs.r-wasm.org/webr/), ohne Installation und ohne Server.

## Was drin ist

- **Blöcke 1–7** als Übersicht. Die Blöcke 1, 2, 3, 5 und 7 sind fertig, die anderen folgen.
- **Theorie** mit Code-Beispielen, die man direkt ausführen und verändern kann (inkl. Plots).
- **Drei Übungstypen:**
  - *Code*: Du schreibst R-Code, die App vergleicht dein Ergebnis automatisch mit der Musterlösung.
  - *Output lesen*: Eine echte R-Ausgabe, dazu eine Frage (z.B. «Welche Zahl ist der p-Wert?»).
  - *Interpretation*: Multiple Choice zu Hypothesen, p-Wert, Fehlerarten.
- **Wiederholen**: Falsch gelöste Aufgaben kommen wieder, richtig gelöste nach immer längeren Pausen (1, 3, 7, 16, 35 Tage).
- **Welcher Test?**: Trainer, der Situationen beschreibt; du wählst Binomial-, t- oder Chi²-Test.
- **Spickzettel** mit den wichtigsten Funktionen pro Block, druckbar für die Open-Book-Prüfung.
- **R-Konsole** zum freien Ausprobieren.

Der Fortschritt wird nur im Browser gespeichert (localStorage).

## Lokal starten

Es braucht keinen Build-Schritt, nur einen einfachen Webserver:

```sh
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## Online stellen (GitHub Pages)

Einmalig im Repo unter *Settings → Pages → Build and deployment → Source* «GitHub Actions» wählen. Danach wird jeder Push auf `main` automatisch geprüft und veröffentlicht.

## Neue Aufgaben hinzufügen

Alle Inhalte liegen als JSON in `content/`:

| Datei | Inhalt |
|---|---|
| `content/blocks.json` | Liste der Blöcke; `"ready": true` schaltet einen Block frei |
| `content/blocks/blockN.json` | Theorie und Aufgaben eines Blocks |
| `content/welcher-test.json` | Situationen für den «Welcher Test?»-Trainer |
| `content/spickzettel.json` | Spickzettel |

Aufgabentypen in `blockN.json`:

```jsonc
// Code-Aufgabe: verglichen wird der Wert des letzten Ausdrucks
{ "id": "b3-code-dbinom", "type": "code", "title": "…", "prompt": "…",
  "starter": "", "solution": "dbinom(3, 8, 0.25)", "hint": "…",
  "check": ".res$p.value" }   // optional: was verglichen wird (.res = letzter Wert)

// Output lesen: "output" wird automatisch erzeugt (npm run content)
{ "id": "…", "type": "output", "code": "binom.test(21, 60, 1/6)",
  "prompt": "…", "options": ["…"], "answer": 0, "explanation": "…" }

// Multiple Choice
{ "id": "…", "type": "mc", "prompt": "…", "options": ["…"], "answer": 1, "explanation": "…" }

// Zahl eingeben
{ "id": "…", "type": "numeric", "prompt": "…", "answer": 6, "tolerance": 0, "explanation": "…" }
```

Nach dem Bearbeiten:

```sh
npm install
npm run content   # führt alle Lösungen mit echtem R aus und schreibt die R-Ausgaben
npm test          # nur prüfen (läuft auch automatisch auf GitHub)
```

Der Test prüft, dass jede Musterlösung läuft und die Prüfung besteht, dass eine falsche Antwort abgelehnt wird und dass die gespeicherten R-Ausgaben aktuell sind.

## DescTools

DescTools lässt sich in webR derzeit nicht laden (die Abhängigkeit `rootSolve` fehlt dort). `library(DescTools)` gibt im Browser deshalb nur einen Hinweis aus. Die im Kurs wichtigsten Funktionen `MeanCI`, `BinomCI`, `BinomCIn`, `CramerV`, `ContCoef`, `RelRisk`, `OddsRatio`, `Freq` und `VIF` sind in `js/prelude.R` mit Base R nachgebaut. Für `Desc`, `PercTable` usw. braucht es weiterhin RStudio.

Excel-Dateien von signorell.net können im Browser nicht geladen werden. Für die Kursdatensätze gibt es in `js/prelude.R` nachgebaute Versionen mit denselben Spalten, aber künstlichen Werten (bisher `kisten` und `werbemix`). Sie sind direkt als Objekte geladen, und `read_xlsx("http://www.signorell.net/buch/kisten.xlsx")` liefert die nachgebaute Version. Weitere Datensätze kommen in `.rl_daten` dazu.

## Aufbau

```
index.html            Einstieg
css/style.css         Gestaltung (hell und dunkel)
js/app.js             Seiten und Aufgaben
js/r.js               Anbindung an webR
js/prelude.R          R-Hilfsfunktionen (Prüfung, DescTools-Ersatz)
js/progress.js        Fortschritt und Wiederholung
js/md.js              Mini-Markdown für die Texte
tools/content.mjs     Prüft Aufgaben mit webR in Node
```
