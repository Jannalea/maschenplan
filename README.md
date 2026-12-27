# Knit with me

Mit dieser App arbeitest du Strickanleitungen Schritt für Schritt ab. Sie läuft im Browser, lässt sich auf dem Handy wie eine App installieren und funktioniert danach auch ohne Internet.

Deine Projekte, Dateien und dein Fortschritt liegen nur im Browser deines Geräts. Sie landen nie bei GitHub.

## Veröffentlichen, Klick für Klick

Am einfachsten geht das am Computer. Du brauchst etwa 10 Minuten.

### 1. Dateien bereitlegen

1. Lade `maschenplan.zip` herunter.
2. Entpacke die Datei: unter Windows mit Rechtsklick → **Alle extrahieren**, am Mac mit einem Doppelklick.
3. Öffne den Ordner. Du siehst darin unter anderem `index.html` und `app.js`.

### 2. Bei GitHub anmelden

1. Öffne <https://github.com>.
2. Klicke auf **Sign up** und lege ein kostenloses Konto an. Hast du schon eines, klicke auf **Sign in**.

### 3. Ablage („Repository“) anlegen

1. Klicke oben rechts auf das **+** und dann auf **New repository**.
2. Trage bei **Repository name** ein: `maschenplan`
3. Wähle **Public**. Mit einem kostenlosen Konto ist das für GitHub Pages nötig. Öffentlich ist dann nur der Programmcode, nicht deine Projekte.
4. Lass alles andere, wie es ist, und klicke unten auf **Create repository**.

### 4. Dateien hochladen

1. Klicke auf der neuen Seite auf den Link **uploading an existing file**. Siehst du ihn nicht, klicke auf **Add file** → **Upload files**.
2. Markiere im entpackten Ordner **alle Dateien** (Windows: Strg + A, Mac: Cmd + A) und ziehe sie ins Browserfenster. Ziehe die einzelnen Dateien hinein, nicht den Ordner und nicht die ZIP-Datei.
3. Warte, bis alle Dateien aufgelistet sind.
4. Klicke unten auf **Commit changes**.

### 5. Seite einschalten

1. Klicke oben auf **Settings**.
2. Klicke links auf **Pages**.
3. Wähle unter **Source** den Eintrag **Deploy from a branch**.
4. Wähle darunter bei **Branch** den Eintrag **main** und daneben **/ (root)**.
5. Klicke auf **Save**.
6. Warte ein paar Minuten und lade die Seite neu. Oben steht dann deine Adresse. Sie sieht so aus:
   `https://dein-name.github.io/maschenplan/`

## Aufs Handy holen

**Wichtig beim iPhone:** Installiere die App zuerst und lege deine Projekte erst danach an. Safari und die installierte App haben getrennte Speicher.

**iPhone (Safari)**
1. Öffne deine Adresse in Safari.
2. Tippe auf das Teilen-Symbol (Quadrat mit Pfeil nach oben).
3. Tippe auf **Zum Home-Bildschirm** und dann auf **Hinzufügen**.
4. Öffne Knit with me ab jetzt über das neue Symbol.

**Android (Chrome)**
1. Öffne deine Adresse in Chrome.
2. Tippe oben rechts auf die drei Punkte.
3. Tippe auf **App installieren** oder **Zum Startbildschirm hinzufügen**.

Öffne die App einmal mit Internet. Ob sie danach offline bereit ist, steht unter **Einstellungen** (Zahnrad) → **Auf diesem Gerät**.

## Eine Anleitung einlesen

Du brauchst dafür ein Konto bei <https://claude.ai>, aber keinen API-Schlüssel.

1. Tippe auf **Neues Projekt**. Wähle ein PDF oder Fotos aus, oder füge Text ein. Mehr ist nicht nötig: Den Namen übernimmt die App aus der Anleitung, wenn du keinen eingibst. Enthält das PDF ein Foto, wird es automatisch zum Projektfoto. Ein anderes wählst du im Projekt-Menü unter **Name, Foto und Dateien**.
2. Tippe auf **Prompt kopieren**. Anleitung und Auftrag werden zusammen kopiert. Öffne danach Claude.
3. Tippe dort lange ins Textfeld, wähle **Einsetzen** und sende ab. Nur bei Fotos und eingescannten PDFs musst du die Datei zusätzlich anhängen, die App sagt es dir.
4. Kopiere den ganzen Code-Block aus der Antwort.
5. Gehe zurück zu Knit with me, tippe auf **Kopierte Antwort einfügen** und dann auf **Prüfen und übernehmen**.
6. Wähle deine Größe. Nennt die Anleitung Maße, stehen sie dabei.
7. Du siehst Garn, Nadeln und Maschenprobe auf einen Blick. Tippe auf **Losstricken**. Claude kann sich irren: Bei unklaren Aufgaben steht beim Stricken **Bitte prüfen**.
8. Tippe auf **Losstricken**.

Meldet die App Fehler, tippe auf **Fehlerliste für Claude kopieren** und füge die Liste im selben Chat ein. Wurde die Antwort abgeschnitten, schreibe im Chat „weiter“ und füge den zweiten Teil direkt hinter dem ersten ein.

Die Anleitung geht dabei an Claude, weil du sie selbst in den Chat stellst. Die App selbst verschickt nichts.

## Anderes Garn oder andere Nadeln

Stricke eine Maschenprobe und tippe vor dem Start oder beim Stricken im Menü auf **Maschenprobe vergleichen**. Die App zeigt, wie groß das fertige Teil wird, und schlägt eine andere Nadel oder Größe vor. Die Maschenzahlen der Anleitung ändert sie nicht.

## Beim Stricken

- Tippe auf **✓**, wenn eine Reihe **fertig** ist. Du kannst auch direkt in der Liste abhaken. Vergessen? Tippe auf die letzte fertige Reihe, dann werden alle davor mit abgehakt. Ein Tipp auf eine erledigte Reihe öffnet sie wieder.
- Das Projekt ist in 2 bis 8 große Teile gegliedert. Ist ein Teil fertig, färbt es sich in der Zeichnung deines Strickstücks ein. Du siehst sie dann und immer auf der Startseite. Dort gibt es auch ein Wollknäuel für jedes fertige Teil. Die Garnfarbe wählst du vor dem Start, ändern kannst du sie im Menü unter **Zeichnung und Farbe**.
- Über den Tasten steht, was du zuletzt abgehakt hast und wann.
- Im roten Kasten **Jetzt** steht immer, was in dieser Reihe zu tun ist. Beim ersten Mal ausführlich, danach kurz.
- Notizen schreibst du im Menü unter **Notiz zu dieser Aufgabe**. Dort steht auch das **Glossar**.
- Jedes Projekt besteht aus **Teilen** (z. B. Bündchen), jedes Teil aus **Aufgaben**. Unter **Alle Teile und Aufgaben** siehst du alles auf einen Blick.
- Verstehst du etwas nicht, tippe auf **Claude fragen**. Die App kopiert deine Frage mit den Angaben zur Aufgabe, du fügst sie bei Claude ein.
- **Rückgängig** nimmt die letzten 100 Eingaben zurück, auch nach einem Neustart.
- Tippst du auf die große Zahl unten, kannst du deine Stelle direkt eingeben.
- Gepunktet unterstrichene Wörter erklären sich beim Antippen.
- Steht in der Anleitung nur ein Maß („bis 40 cm“), zählst du mit und tippst am Ende auf **Maß erreicht**. So eine Aufgabe zählt im Balken wie eine Reihe.
- Korrekturen an den Aufgaben gelten für die gerade gewählte Größe.

## Backup

Löschst du die Browserdaten oder verlierst du das Handy, sind die Projekte weg. Mach deshalb ab und zu ein Backup:

1. Öffne **Einstellungen** → **Backup erstellen**.
2. Lege die Datei woanders ab, zum Beispiel in einem Cloud-Speicher.

Mit **Backup einspielen** holst du alles zurück, auch auf einem anderen Gerät. Das Backup enthält deine Anleitungen und Fotos. Lade es nicht in das öffentliche Repository hoch.

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Unter der Adresse steht „404“ | Warte einige Minuten. Prüfe, ob `index.html` direkt im Repository liegt und nicht in einem Unterordner. |
| Ein Doppelklick auf `index.html` zeigt nur „wird geladen“ | Das ist normal. Die App läuft nur über die Internetadresse. |
| Der Bildschirm geht trotzdem aus | Schalte den Energiesparmodus aus oder stelle die Bildschirmsperre länger. |
| Das PDF lässt sich nicht öffnen | Es ist vielleicht mit einem Passwort geschützt. Nimm dann Fotos oder Bildschirmfotos. |

## App später ändern

Lade geänderte Dateien wieder über **Add file** → **Upload files** hoch. Erhöhe dabei in `sw.js` die Nummer in `maschenplan-v16`, zum Beispiel auf `maschenplan-v17`. Sonst zeigen die Handys weiter die alte Fassung. Deine Projekte bleiben erhalten.

## Dateien

| Datei | Aufgabe |
|---|---|
| `index.html`, `styles.css`, `thema.js` | Seite, Aussehen, Hell/Dunkel |
| `app.js` | Oberfläche |
| `fortschritt.js` | Zählen, Abhaken, Rückgängig |
| `format.js` | JSON-Format, Prüfung, Prompt |
| `glossar.js` | Abkürzungen |
| `daten.js` | Speicherung und Backup |
| `original.js` | Anzeige von PDF und Fotos |
| `probe.js` | Maschenproben vergleichen |
| `zeichnung.js` | Zeichnung und fallende Maschenmarkierer |
| `beispiel.js` | Beispielmütze |
| `sw.js`, `manifest.webmanifest`, `icon-….png` | Offline-Nutzung und Installation |
| `pdf.min.js`, `pdf.worker.min.js`, `pdfjs-lizenz.txt` | PDF.js 4.10.38 von Mozilla, Apache-Lizenz 2.0 |
