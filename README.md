# PartyPlay 🎮 – lokale TV + Handy Partyspiele

TV als Host, Handys als Controller – **komplett im privaten Netzwerk, keine Cloud**.
Spiele (18, alle auch ohne TV spielbar; 17 davon komplett offline): **Quiz**, **Zeitvideo** (YouTube-Videos zeitlich einordnen, holt die Clips per offiziellem Embed aus dem Internet),
**Airhockey** (2 Teams, TV-Spielfeld + Handy-Schläger, 2–12),
**Heiße Kartoffel** (2–12, Weitergeben bevor die Lunte brennt), **Kreuz & Kreis** (Drei in einer Reihe, 2),
**Flottenjagd** (Schiffe versenken 8×8, 2), **Maulwurf-Alarm** (1–12, 30 s Reaktions-Klopfen),
**Schach** (Brett antippen),
**Farbrausch** (Farb-Kartenspiel, 2–6), **Stadt-Land-Fluss** (2–8, Timer + TV-Kontrolle), **Bingo** (2–12),
**Vier in einer Reihe** (2), **Dorf & Wölfe** (4–12, geheime Rollen), **Geheimworte** (4+, 2 Teams + Chefs mit Geheim-Schlüssel),
**Bluff-Poker** (2–8, Hold'em light mit Chips), **Malen & Raten** (3+, Canvas auf Handy, 90 s),
**Würfelglück** (1–6, Kniffel-Blatt mit Bonus), **Wortverbot** (4+, 2 Teams, 151 Karten, 60 s).

Tech: **Node 20 + Express + Socket.IO** (Server), **React 18 + Vite** (UI, `dist/` committed – kein Build im CT), Port **8080**, In-Memory Räume (kein DB nötig).
Proxmox-Stil: Installation wie **Proxmox VE Community Scripts** mit Einzeiler.

## Einzeiler (auf dem Proxmox-Host als root)

```bash
bash -c "$(wget -qLO - https://raw.githubusercontent.com/HatchetMan111/SpielSpass/main/install/partyplay.sh)"
```

Mit eigenen Werten (`CTID` ist optional – ohne Angabe nimmt das Script die nächste freie ID ab 200; ist die Wunsch-ID von einer VM belegt, rückt es automatisch weiter):

```bash
CTID=245 GH_USER=HatchetMan111 GH_REPO=SpielSpass bash -c "$(wget -qLO - https://raw.githubusercontent.com/HatchetMan111/SpielSpass/main/install/partyplay.sh)"
# DEBUG mit vollem bash -x Log:
DEBUG=1 bash -c "$(wget -qLO - https://raw.githubusercontent.com/HatchetMan111/SpielSpass/main/install/partyplay.sh)"
```

Was das Script tut (idempotent, `set -euo pipefail`):
1. Prüft root + Proxmox (`pveversion`, `pct`); nutzt ein vorhandenes `debian-12-standard`-Template auf `TEMPLATE_STORAGE` oder lädt das neueste passende per `pveam` (die exakte Version im Default veraltet regelmäßig → automatischer Fallback)
2. Erstellt den LXC (ohne `CTID`: sucht zuerst einen bestehenden CT mit Hostname `partyplay` → idempotenter Update-Pfad; sonst nächste freie ID ab 200; Default 2 vCPU / 2 GB RAM / 8 GB Disk, `onboot: 1`, DHCP auf `vmbr0`)
3. Installiert Abhängigkeiten inkl. Node.js (Debian-12-Paket ≥18; falls zu alt → Node 20 via Nodesource), klont das Repo nach `/opt/partyplay`, `npm ci --omit=dev`, legt `/opt/partyplay/data` an (Demo-Videos als Startwert)
4. Installiert + startet `partyplay.service` (`Restart=always`, `After=network-online.target`)
5. Verifiziert `systemctl is-active` + `/api/health` + `/`, `/tv`, `/play`, `/admin` und gibt finale URLs + Container-IP aus

Erwartete Ausgabe am Ende:

```
[partyplay] FERTIG ✅  PartyPlay läuft!
  TV  : http://10.120.1.93:8080/tv?room=<CODE>  (erstellt automatisch einen Raum)
  Lobby (TV+Handy): http://10.120.1.93:8080/
  Handy: http://10.120.1.93:8080/play?room=<CODE>
  Admin (Zeitvideo / YouTube-Links): http://10.120.1.93:8080/admin
  Container: CT 209 (onboot=1), Service: systemctl status partyplay (im CT)
  Update: CTID=209 bash -c "$(wget -qLO - https://raw.githubusercontent.com/HatchetMan111/SpielSpass/main/install/partyplay.sh)" _ update
  Deinstall: pct stop 209 && pct destroy 209
```

(Beispiel vom Testlauf auf ProxSmartHome – IP und CTID können bei dir abweichen.)

## Spielen (Rumpus-Prinzip: TV ist Host, Handy ist Controller)

1. **TV** öffnen: `http://<LXC-IP>:8080/tv` → erstellt **automatisch** einen Raum und zeigt **Code + QR + Beitritts-URL** groß an. Kein Erstellen per Hand nötig.
2. **Handys** (gleiches WLAN): URL vom TV öffnen oder **QR scannen** → **Code + Name + Emoji** eingeben → „Beitreten“. Wer drin ist, erscheint **live auf dem TV** (mit Emoji, inkl. Rauswurf per ✕ am TV).
3. **Ohne TV geht alles auch:** Jedes Handy hat unten eine „🎬 Spielsteuerung“ (Start/Stopp/Ziehen/Weiter) – ideal, wenn ihr in **verschiedenen Zimmern** sitzt. Einladungs-Link per „🔗 Einladungs-Link kopieren“ teilen.
4. Quiz: TV/Handy zeigt Frage, Handy antwortet (15 s). Schach: **Brett antippen** (Figur → grüne Punkte → Ziel), Brett dreht sich je nach Farbe mit. Farbrausch: Handkarten tippen, „Karte ziehen“ wenn nichts passt.
5. SLF: Buchstabe am TV/Handy, Wörter am Handy, Stopp + Auswerten von überall, ungültige Wörter antippbar. Bingo: Karte automatisch aufs Handy, „BINGO rufen“ wird geprüft. Vier: Farbe wählen, Spalte tippen. Wölfe: Rolle geheim aufs Handy, nachts handeln, tags abstimmen – Moderation von TV oder Handy.
6. Geheimworte: Chef-Ansicht (Farb-Schlüssel) vs. Rate-Ansicht (Wörter antippen) auf dem Handy. Bluff: Hole Cards geheim, Check/Call/Fold-Buttons, Pot + Community Cards auf TV. Malen: Finger-Canvas auf Handy (5 Farben), Raten per Text, Punkte für Rater + Maler. Würfel: Würfel antippen = halten, Kategorien-Blatt, Bonus ab 63. Wortverbot: Karte nur für Erklärer + Gegner-Team sichtbar, Richtig/Skip/Verstoß-Buttons, Teamwechsel nach 60 s.
7. **Komfort:** „🔔 DU bist am Zug“ + Ton/Vibration, Online-Punkte (●/○), Sitz/Hand/Punkte überleben WLAN-Abbrüche (autom. Reconnect, 10 Min. Karenz). Offline-Spieler bei Farbrausch per „⏭ Zug überspringen“ übergehbar.

## Zeitvideo 🎬 (YouTube-Videos zeitlich einordnen, v0.9.1)

Vorbild GOALSTAR, aber selfhosted: Der TV spielt ein YouTube-Video (offizieller YouTube-Embed-Player,
`youtube-nocookie`, kein Download), jede:r Spieler:in ordnet das Ereignis in die **eigene Zeitlinie** ein.
Richtige Lücke = 100 Punkte; die Karte wird danach bei allen an der richtigen Stelle eingefügt.
Jede Zeitlinie startet mit zwei **Ankerkarten** (z. B. 1963, 1990). Eine Partie nutzt alle aktiven Videos
in zufälliger Reihenfolge; 45 s Zeit pro Runde, Auto-Auflösung sobald alle Online-Spieler eingeordnet haben
(Offline blockiert nicht; der Host kann die Auflösung auch erzwingen). Jahr und Titel erscheinen erst bei der
Auflösung – der Videotitel wird im Player maskiert, Klicks auf YouTube-Links sind blockiert. Ohne TV lässt sich
das Video auch auf dem Handy öffnen.

### So funktioniert's – 5 Beispiele zum Ausprobieren

Die 5 Beispiel-Clips sind frei nutzbar (NASA, Blender Open Movies, erstes YouTube-Video) und alle im echten
YouTube-Player auf Einbettbarkeit geprüft. In `/admin` stehen sie unter „5 Beispiele zum Ausprobieren“ mit
Ein-Klick-Übernahme (einzeln oder alle) – oder einfach Link + Jahr von Hand eintragen:

| Jahr | Titel | Link |
|---|---|---|
| 1969 | Apollo 11: Landung auf dem Mond (NASA) | https://www.youtube.com/watch?v=nOcDftgR5UQ |
| 2005 | Me at the zoo – das erste YouTube-Video | https://www.youtube.com/watch?v=jNQXAC9IVRw |
| 2008 | Big Buck Bunny (Blender Open Movie, Ausschnitt 0:00–1:20) | https://www.youtube.com/watch?v=aqz-KE-bpKQ |
| 2012 | Tears of Steel – Teaser (Blender Open Movie) | https://www.youtube.com/watch?v=WwHux5QZfC8 |
| 2021 | NASA: Perseverance landet auf dem Mars | https://www.youtube.com/watch?v=GUqsH5y1j1M |

Ablauf in 4 Schritten: 1. **Admin** (`/admin`): Video + Jahr + optional Titel/Schnitt eintragen (oder Beispiel
übernehmen). 2. **TV** (`/tv`): Raum öffnen, „Zeitvideo“ wählen, „Spiel starten“. 3. **Handys** (`/play?room=CODE`):
beitreten, Video am TV ansehen. 4. Sobald das Video endet (oder der Host überspringt), Lücke in der eigenen
Zeitlinie antippen, bestätigen, Auflösung mit Jahr/Titel + Punkten abwarten, „Weiter →“.

**Videos pflegen:** `http://<LXC-IP>:8080/admin` (LAN, kein Login) – YouTube-Link oder Video-ID einfügen,
Jahr (Pflicht), Titel (optional, sonst per YouTube-oEmbed), Start/Ende (mm:ss) für den Ausschnitt, aktiv/inaktiv,
Vorschau. Jahre müssen eindeutig sein (auch gegenüber Ankerkarten). Daten liegen in
`/opt/partyplay/data/videos.json` (nicht im Git, übersteht Updates; beim ersten Start werden die 5 Beispiele
aktiv + 10 Fußball-Demo-Clips inaktiv aus `content/demo-videos.json` kopiert; die 5 Beispiele stehen zusätzlich
in `content/example-videos.json`).

> **YouTube & Recht:** TV und Handys brauchen Internet zu YouTube; die LXC-App selbst nur für oEmbed.
> Es wird nichts heruntergeladen oder gehostet – Wiedergabe nur über den offiziellen Player. Fußball-Clips sind
> urheberrechtlich geschützt (Bundesliga-Tore: DFL): für private Runden per Embed okay, öffentliche/gewerbliche
> Veranstaltungen brauchen eine Lizenz. Keine Marken „GOALSTAR“/„Bundesliga“ in der App. Videos können bei
> YouTube verschwinden oder Embed sperren → Fehlerhinweis im Player, Host kann die Runde überspringen.

## Airhockey 🏒 (TV-Spielfeld + Handy-Schläger, v0.10.0)

Klassisches Airhockey als eigenes TV+Handy-Spiel: Der TV zeigt die Spielfläche (Canvas, 200 × 100 Rink-Einheiten),
jedes Handy ist ein Schläger. Zwei Teams – **🔴 Rot** (linkes Tor) und **🔵 Blau** (rechtes Tor) –, 2–12 Spieler,
jeder mit eigenem Schläger.

**Ablauf:** 1. Am Handy **Team wählen** (🔴 Rot / 🔵 Blau); wer keins wählt, wird beim Start automatisch
ausbalanciert. 2. „Spiel starten“ (TV oder Handy) → 3-2-1-Countdown, dann fällt der Puck in der Mitte.
3. Auf dem Handy-Feld den Finger ziehen: das Quadrat ist deine eigene Hälfte, dein Tor ist unten; der Schläger
folgt dem Finger (Server begrenzt ihn auf deine Hälfte). 4. **Erster auf 7 Tore** gewinnt (Ziel per
`ah:start { target }` anpassbar, 1–15). Nach jedem Tor: kurze Pause, Positionen zurück, neuer Countdown.

**Technik:** Server-autoritative Physik mit **50 Hz Tick** (`AH_TICK_MS = 20 ms`, 2 Substeps), Bandenreflexion,
Schläger-Impuls (max. 290 E/s, Puck max. 360 E/s, nach Kontakt min. 55 E/s), Toröffnung y 32–68, Anti-Stuck-Nudge.
Der Server schickt 50×/s einen kompakten `ah`-Snapshot (Puck, Schläger, Score, Phase, Countdown); nur die
Airhockey-Bühne/der Controller hängt am `AhLiveContext`, der Rest der TV-/Handy-Seite rendert nicht mit.
Team-/Sitzwechsel, Start und Phasenwechsel laufen als normaler `state`-Broadcast.

**Events:** `ah:seat { team: 'L'|'R' }`, `ah:start { target? }`, `ah:move { x, y }` (Rink-Koordinaten 0–200 / 0–100).
Phasen: `lobby` → `count` → `play` → `goal` → (`count` …) → `done`. Kein WebRTC, kein Internet – läuft komplett im LXC.
Tests: `test/airhockey.js` (Physik-Einheiten + Socket-E2E inkl. Teams, Start, Snapshots, Clamp, Tor/Sieg, Reconnect).

## Heiße Kartoffel 🥔 (2–12, v0.11.0)

Ein Glücks-/Reaktionsspiel: Eine tickende Kartoffel wandert reihum. Wer sie hält, wenn die Lunte brennt (💥),
fliegt raus – weiter geht's mit einer neuen, zufällig langen Lunte, bis nur noch eine Person übrig ist.

**Ablauf:** 1. „Spiel starten“ (TV oder Handy) – ab 2 Mitspielern. Der Server wählt eine Startperson und eine
zufällige Lunte (8–16 s, nicht sichtbar – nur die tickende Kartoffel-Animation). 2. Wer die Kartoffel hat, sieht
am Handy alle übrigen Spieler:innen als große Buttons und tippt auf ein Ziel, um weiterzugeben (550 ms
Weitergabe-Sperre pro Empfang). 3. Läuft die Lunte ab, explodiert die Kartoffel: 2,2 s 💥-Pause, dann nächste
Runde mit allen Übrigen. 4. Bei nur noch einer Person: Sieg mit Konfetti. Ohne TV geht's genauso – die
Steuerung ist auf jedem Handy.

**Technik/Events:** `hot:start`, `hot:pass { target }`; Server-Timer für Lunte/Auflösung, Weitergabe nur an
lebende, online Spieler:innen. Verliert der Halter die Verbindung, wandert die Kartoffel automatisch weiter;
scheidet jemand endgültig aus (Kick/10-Min-Aufräumen), gewinnt bei ≤1 Übrigem sofort die letzte Person.
Tests: `test/partygames.js`.

## Kreuz & Kreis ❌⭕ (Tic-Tac-Toe, 2, v0.11.0)

Klassisches Drei-in-einer-Reihe auf 3×3 – ohne Markennamen. TV zeigt das große Brett, beide Spieler:innen
tippen am Handy auf ein freies Feld. X beginnt; wer zuerst drei in einer Reihe (waagerecht, senkrecht oder
diagonal) hat, gewinnt die Runde. Die Serie läuft weiter: Nach „Neue Runde“ wechselt die Startseite (X/O),
die Siege bleiben stehen; Unentschieden zählen separat. Sitze werden am Handy gewählt (X/O), Zuschauer
können nicht ziehen.

**Events:** `ttt:seat { mark: 'X'|'O' }`, `ttt:move { cell: 0..8 }`, `ttt:reset`. Tests: `test/partygames.js`.

## Flottenjagd 🚢 (Schiffe versenken, 2, v0.11.0)

Klassische Schiffe-versenken-Partie auf 8×8 für zwei Spieler:innen (Seite 🅰/🅱): Jeder setzt fünf Schiffe
(Längen 4, 3, 3, 2, 1 = 13 Felder) – waagerecht oder senkrecht, ohne Überlappung. Am Handy wählt man ein Schiff,
dreht die Ausrichtung oder lässt sich die Flotte per „🎲 Zufällig“ setzen; die eigene Flotte bleibt privat
(der Server schickt sie nur an die eigene Seite). Sind beide fertig, wird abwechselnd geschossen: Treffer =
gleich nochmal schießen, Wasser = Gegner ist dran. Ein versenktes Schiff wird als 🔥 markiert und seine Felder
werden sichtbar; wer zuerst alle 5 gegnerischen Schiffe versenkt, gewinnt. Der TV zeigt beide öffentlichen
Schuss-Karten (ohne geheime Flotten), Treffer/Wasser, verbleibende Schiffe und den Zug.

**Events:** `sea:seat { side }`, `sea:fleet { ships }` (Validierung: 5 gerade Schiffe 4/3/3/2/1, im Feld, ohne
Überlappung), `sea:random`, `sea:shoot { cell }` (0–63), `sea:mine` → privates `sea:you`, `sea:reset`.
Tests: `test/partygames.js` (inkl. kompletter Partie bis Sieg und Privatsphäre-Check).

## Maulwurf-Alarm 🔨 (1–12, v0.11.0)

30 Sekunden schnelle Hände: Jede:r Spieler:in bekommt am Handy ein eigenes 3×3-Lochfeld, aus dem zufällig
Maulwürfe (🐹) auftauchen und nach kurzer Zeit wieder verschwinden. Antippen = +1 Punkt (nur solange der
Maulwurf wirklich da ist – der Server prüft die Standzeit). Jede:r spielt gleichzeitig auf dem eigenen Feld,
der TV zeigt die Rangliste mit Punkten, Countdown und am Ende die Sieger:innen (bei Gleichstand mehrere).
Mit 1–12 Mitspieler:innen; wer mitten in der Runde dazukommt, schaut zu und ist beim nächsten Start dabei.

**Technik/Events:** `mole:start`, `mole:whack { hole }`, `mole:mine`; privater Live-Snapshot `mole:you`
(aktive Löcher + Restzeit) alle ~100 ms pro Spieler:in, Server-Tick spawnt/entfernt Maulwürfe. Timings per
Env (`MOLE_MS`, `MOLE_SPAWN_MS`, `MOLE_LIFE_MS`, `MOLE_TICK_MS`) für Tests kürzbar. Tests: `test/partygames.js`.

## Neu in v0.11.0 (4 neue Spiele – eigene Umsetzung nach bekannten Klassikern)

- **Heiße Kartoffel (`hot`)** – 2–12, Lunte 8–16 s, Weitergeben per Tipp, 550 ms Sperre, Ausscheiden bei 💥, letzte Person gewinnt.
- **Kreuz & Kreis (`ttt`)** – Tic-Tac-Toe 3×3, Serie mit wechselnder Startseite und Unentschieden-Zähler.
- **Flottenjagd (`sea`)** – Schiffe versenken 8×8, fünf Schiffe (4,3,3,2,1), private Flotten, Treffer = nochmal, TV-Karten.
- **Maulwurf-Alarm (`mole`)** – 1–12, 30 s Reaktions-Klopfen auf eigenem 3×3-Feld, Live-Snapshots, Rangliste auf dem TV.
- **Urheberfreundlich:** Die vier Spiele sind Ideen bekannter Partyspiele/Klassiker (u. a. von der Spieleliste von
  bigboard.games inspiriert), aber **komplett neu und eigenständig implementiert** – kein fremder Code, keine
  kopierten Assets/Texte, keine Markennamen; alle Regeln, Namen, Sounds/Emojis und Oberflächen stammen aus diesem Repo.
- **Tests:** Neues `test/partygames.js` (Socket-E2E für alle vier inkl. Validierung, Reconnect, Komplettpartien);
  Render-Fixtures & E2E-Render um die vier Spiele erweitert; `npm test` deckt jetzt 18 Spiele ab.

## Neu in v0.10.0 (Airhockey)

- **Neues Spiel `ah`:** TV zeigt die Rink-Canvas (Banden, Mittellinie, Tore, Schläger mit Avataren, Puck), Handys werden zu Schlägern (Finger-Pad = eigene Hälfte, eigenes Tor unten).
- **2 Teams (🔴 Rot links / 🔵 Blau rechts)**, 2–12 Spieler; unzugeordnete Spieler werden beim Start ausbalanciert, Schläger serverseitig auf die eigene Hälfte begrenzt.
- **Server-Physik mit 50 Hz:** Banden, Schläger-Impuls, Anti-Stuck-Nudge, Tor-Erkennung, 3-2-1-Countdown, Tor-Pause, erster auf 7 Tore (Ziel per `ah:start` anpassbar).
- **Live-Snapshots (`ah`) + `AhLiveContext`:** kein 50-Hz-Re-Render der ganzen UI; Tests `test/airhockey.js`, Render-Fixtures & E2E-Render um Airhockey erweitert.

## Neu in v0.9.1 (Umbenennung in Zeitvideo)

- **TorQuiz heißt jetzt Zeitvideo** – überall in TV, Handy, Admin, Startseite, Service, Installer und Doku; die interne Spiel-ID bleibt `tl`.
- **Neutrale Ansagen:** „Wo gehört dieses Video hin?“ statt „Wo gehört das Tor hin?“, „Das Video läuft auf dem Fernseher“ – passt auch zu den freien Beispiel-Clips ohne Fußballbezug.

## Neu in v0.9.0 (TorQuiz + Bugfixes)

- **Umbenennung:** Das Spiel hieß zunächst **Video-Zeitleiste**, ab v0.9.0 **TorQuiz** und seit v0.9.1 **Zeitvideo** (TV, Handy, Admin, Startseite, Service, Installer, Doku); intern bleibt die Spiel-ID `tl`.
- **5 freie Beispiele:** `content/example-videos.json` (NASA, Blender Open Movies, „Me at the zoo“) – im Admin unter „5 Beispiele zum Ausprobieren“ einzeln oder mit einem Klick übernehmbar; Demo-Seed startet mit 5 Beispielen aktiv, 10 Fußball-Demos inaktiv.
- **Spät-Einsteiger gefixt:** Wer mitten im Spiel beitritt, erbt die bestehende Zeitlinie (Anker + bereits aufgelöste Karten) und kann die aktuelle Runde normal mitspielen; die korrekte Lücke wird pro Spieler berechnet.
- **Private Spieldaten gefixt:** Der Handy-Client fordert Hände/Rollen/Karten wieder an (`fr:hand`, `wolf:role`, `gkey`, `bhand`, `mword`, `vcard`, `bcard`) – Wolf-Rollen, Geheimworte-Schlüssel, Bluff-Hände usw. waren im React-Client leer.
- **Zeitvideo-Steuerung:** Phasenabhängige Buttons (Video überspringen / Auflösung zeigen / Weiter), „Auflösung erzwingen“ (`tl:revealNow`), Offline-Spieler am TV markiert, Punktestand nur fürs aktive Spiel.
- **Content-Store:** parallele Schreibvorgänge überschreiben sich nicht mehr, oEmbed-Timeout sauber aufgeräumt, Beispiele in der API; Admin behält ungespeicherte Anker beim Video-Toggle, zeigt Zeiten als mm:ss und hat „Erneut laden“ bei API-Fehlern.
- **Player:** Ladezustand mit Fallback (kein Hänger, wenn der Start nicht greift).

## Neu in v0.8.0 (Video-Zeitleiste)

- **Neues Spiel `tl`:** YouTube-Videos am TV, Einordnen am Handy, Einzel-Zeitlinien mit Ankerkarten, 100 P pro richtig, Endstand + Konfetti.
- **Admin-Seite `/admin`:** Videos/Anker per Web-UI pflegen, oEmbed-Titel, Start/Ende, Vorschau, Aktiv-Toggle, deutsche Fehlermeldungen (ungültiger Link, doppeltes Jahr, Anker-Kollision).
- **Spoiler-Schutz:** `title`/`year` verlassen den Server erst bei `reveal`; pro Handy private Timeline (`tl:mine` → `tl:you`); YouTube-Player ohne Controls/Empfehlungen, Overlay + Titel-Maske, eigener Play-Button (Autoplay-Sperre).
- **Robust:** Offline-Spieler blockieren die Auflösung nicht, Reconnect übernimmt Timeline/Abgabe/Punkte, Timer-Cleanup bei Spielwechsel/Disconnect, Admin-API testet YouTube-URLs.
- **Tests:** `test/timeline.js` (30+ Socket-/API-Prüfungen), Render-Fixtures + E2E-Render um `tl` erweitert (`npm test`).

## Neu in v0.7.0 (React/Vite-UI + Stabilität)

- **Kompletter UI-Neubau mit React 18 + Vite:** Startseite, TV-Host und Handy-Controller sind jetzt eigene React-Apps (Multi-Page-Build, `dist/` committed). Modernes Dark-Theme (CSS-Variablen, Gradient-Cards, Animationen), TV-Typografie mit `clamp()`, Toasts statt `alert()`, tickende Countdowns überall.
- **Eingaben überleben Broadcasts (größter UX-Bug der alten UI):** Bei SLF, Geheimworte-Hinweis und Malen-Tipp löschte jede Broadcast-Aktualisierung (z.B. ein anderer Spieler submitet) das Feld, in das man gerade tippte. React-Local-State fixt das dauerhaft.
- **Raum-Gnadenfrist (60 s):** Geht der TV-Socket kurz verloren (Display aus, Tab im Hintergrund, WLAN-Zicken), wurde der Raum sofort gelöscht und alle Handys flogen raus. Jetzt räumt der 60-s-Sweep erst danach auf – ein schneller Reconnect rettet alles.
- **PID-Kollision TV/Handy gefixt:** Beide Seiten nutzten denselben `localStorage`-Key – wer TV und Handy im selben Browser testete, klaut beim Join den TV-Sitz (Join relinkete den Host). Jetzt eigene Keys + Server relinket nur noch zu *offline* Einträgen.
- **SLF-Auswertung zählt nicht mehr doppelt** („Auswerten" mehrfach getippt = Punkte ×N), Auto-Einsammeln sobald alle abgegeben haben.
- **Bluff-Chips & Malen-Punkte überleben den Reconnect** (waren bisher an die Socket-ID gebunden und beim Relink verloren).
- **Schach-Zugrechte:** Nur die Sitzenden dürfen ziehen (freie Sitze werden beim ersten Zug automatisch eingenommen). Quiz-Antworten werden validiert. Spielwechsel auf das laufende Spiel resetet nicht mehr.
- **Wortverbot-Deadlock** bei leerem Team behoben (Timer stoppt sauber).
- **Tests auf React umgestellt:** `renderToStaticMarkup` statt jsdom – 80 Fixtures + 249 echte Server-States, dazu Vollspiel-E2E (`npm test`).

## Neu in v0.6.4 (Spiel-Dynamik)

- **Schach richtig gefärbt:** echte weiße/ schwarze Glyphen mit Kontur (auf hellen + dunklen Feldern lesbar)
- **Farbrausch läuft:** TV ist raus aus der Zugfolge (kein Hängen mehr), Zuschauer-Schutz bei spätem Einstieg, Mindestspieler-Meldung
- **Vier:** Spalten direkt auf dem Brett antippen (zusätzlich zu ↓-Tasten)
- **SLF stabil:** kein Phantom-Einsammeln bei Runden-Neustart, Spät-Einsteiger schreiben sofort mit
- **Countdowns überall:** Quiz/SLF/Malen/Wortverbot zeigen ⏱-Restzeit auf TV + Handy
- **Test-Rig Vollspiele:** Schachmatt-Partie, Farbrausch bis Sieg, Würfel-Blatt komplett (`node test/gameplay-full.js`)

## Neu in v0.6.3 (Visual + Ergebnis-Feeling)

- **Bingo-TV ist eine echte Tafel:** alle 75 Zahlen im B/I/N/G/O-Raster, Gezogene grün, aktuelle pulsiert
- **Siege fühlen sich an:** Konfetti-Regen + Fanfare auf dem TV, Fanfare + Vibration auf Handys (einmalig pro Sieg)
- **Quiz persönlich:** Handy zeigt „✅ Richtig! +100" oder „❌ – richtig wäre X" statt nur „warten"
- **Mehr Vorschau:** Vier-Brett auch auf Handy, Farbrausch-Topkarte groß, Bingo-Zahl riesig

## Neu in v0.6.2 (Spielwahl + Quiz-Fluss)

- **Spielwahl geht immer:** TV-Picker sperrt nichts mehr (Mindestspieler nur als Hinweis) + **Handys können das Spiel wechseln** (🎬 Steuerung → Icon-Leiste) – kein Festkleben auf Quiz mehr, auch ohne TV
- **Quiz läuft von allein:** nach Reveal automatisch nächste Frage (6 s), TV-„Weiter" nur noch zum Überspringen; Neustart mitten im Reveal ist timersicher (kein Phantom-Skip)
- Geprüft: Handy→TV Spielwechsel, Auto-Weiter, manueller Skip, 246 Render-Pfade

## Neu in v0.6.1 (Spiel-Systematik)

- **Quiz-Progress auf TV:** „X / Y Antworten drin" + ✅/⏳ pro Spieler (auch auf Handys sichtbar)
- **Hänge-Bug weg:** Ging ein Spieler offline, wartete das Quiz ewig – jetzt: Offline-Spieler zählen nicht mehr als „fehlen" (Reveal sofort), Rückkehrer zählen wieder, 15-s-Fallback-Timer bleibt
- **Test-Rig:** E2E-Renderer spielt alle 12 Spiele mit echten Sockets und rendert jeden State durch TV+Handy (246 Pfade) – verhindert „weißer Bildschirm"-Regressionen (`node test/e2e-render.js`)

## Neu in v0.6.0 (Rumpus-Join)

- TV erstellt Raum automatisch (kein Umweg mehr), zeigt permanent Code + URL + QR
- Handy: zuerst Code + Name + Emoji, inline Fehler („Raum gibt es nicht“), danach „Du bist drin 👀“ + Live-Roster
- Spiele-Picker mit Sperre („Braucht N+ Spieler“), Host kann Spieler kicken
- Mindestspieler werden serverseitig durchgesetzt (mit Begründung), Startfehler als Meldung statt Funkstille
- Identität (Name + Emoji) bleibt bei Reconnect erhalten

## Neu in v0.4.0

- Schachbrett zum Antippen auf dem Handy (legale Züge grün, letzter Zug markiert, Brett-Flip)
- Alle Spiele komplett ohne TV spielbar (Steuerung auf jedem Handy)
- Reconnect per Geräte-ID + Online-Status + Ton/Vibration bei eigenem Zug
- Lobby als Spiele-Karten mit Spieleranzahl

## Update / Deinstall

```bash
# Update (gleicher CT, neuer Code; Daten in /opt/partyplay/data bleiben erhalten):
CTID=209 bash -c "$(wget -qLO - https://raw.githubusercontent.com/HatchetMan111/SpielSpass/main/install/partyplay.sh)" _ update
# oder aus lokalem Klon:
CTID=209 bash install/partyplay.sh update
# Im LXC: systemctl status partyplay / journalctl -u partyplay -f
# Deinstall:
pct stop 209 && pct destroy 209
```

## Reboot-Test

```bash
pct reboot 209
sleep 15
pct exec 209 -- systemctl is-active partyplay   # → active (Locale-Warnungen auf stderr ignorieren)
curl -fsS http://<LXC-IP>:8080/api/health       # → {"ok":true,...}
```

## Repo-Struktur

```
server.js            # Express + Socket.IO, Räume, alle Spiele-Engines (Quiz/Zeitvideo/Schach/Farbrausch/…)
server/content.js    # Zeitvideo: YouTube-Links + Ankerkarten (JSON-Store, oEmbed, Validierung, Beispiele)
content/             # demo-videos.json (5 Beispiele aktiv + 10 Fußball-Demos inaktiv), example-videos.json (5 freie Beispiele)
data/                # NICHT im Git: videos.json (im LXC unter /opt/partyplay/data)
client/              # React 18 + Vite: index/tv/play/admin (Multi-Page), 18 Spiel-Ansichten je Seite
dist/                # committed Build-Output – der Server liefert dist/ aus, kein Node-Build im CT nötig
test/                # render-smoke (Fixtures), timeline (tl-Socket/API-E2E), airhockey (Physik+Socket-E2E), partygames (hot/ttt/sea/mole), e2e-render (echte Server-States ×React), gameplay-full (Vollspiele)
partyplay.service    # systemd-Unit
install/partyplay.sh # Proxmox LXC Install-Script
```

### Entwicklung / Tests

```bash
npm install && npm install --prefix client   # Dev-Abhängigkeiten
npm run build         # Vite-Build → dist/
npm test              # Render-Fixtures + Zeitvideo-Tests + Airhockey-Tests + Partyspiele-Tests + E2E-Render + Vollspiel-Tests
npm start             # Server auf :8080
```

Hinweise: Schach v1 ohne Rochade/En-passant (Bauern-Umwandlung → Dame). Farbrausch v1 ohne Stapeln. Bluff v1 Fixed-Limit ohne Erhöhen/Seite-Pots. Die 17 klassischen Spiele laufen offline (keine CDN/Fonts, keine Markennamen); nur Zeitvideo bindet YouTube per offiziellem Player ein.

## Roadmap (geplant)

| Spiel | Spieler | Aufwand | Status |
|---|---|---|---|
| Zeitvideo (YouTube-Videos zeitlich einordnen) | 1+ | mittel | ✅ v0.9.0 |
| Airhockey (TV-Spielfeld, Handy-Schläger, 2 Teams) | 2–12 | mittel | ✅ v0.10.0 |
| Heiße Kartoffel (Weitergeben, bevor die Lunte brennt) | 2–12 | klein | ✅ v0.11.0 |
| Kreuz & Kreis (Tic-Tac-Toe, 3×3, Serie) | 2 | klein | ✅ v0.11.0 |
| Flottenjagd (Schiffe versenken, 8×8) | 2 | mittel | ✅ v0.11.0 |
| Maulwurf-Alarm (30 s Reaktions-Klopfen) | 1–12 | mittel | ✅ v0.11.0 |
| Stadt-Land-Fluss (Timer + TV-Kontrolle) | 2–8 | klein | ✅ v0.3.0 |
| Bingo (TV zieht, Handy-Karten auto) | 2–12 | klein | ✅ v0.3.0 |
| Vier in einer Reihe | 2 | klein | ✅ v0.3.0 |
| Dorf & Wölfe (Rollen geheim, TV moderiert) | 4–12 | mittel | ✅ v0.3.0 |
| Geheimworte (327 Wörter, Chef-Schlüssel) | 4+ | mittel | ✅ v0.5.0 |
| Bluff-Poker (Hold'em light, Chips) | 2–8 | mittel | ✅ v0.5.0 |
| Malen & Raten (Canvas, 241 Begriffe) | 3+ | groß | ✅ v0.5.0 |
| Würfelglück (Kniffel-Blatt + Bonus) | 1–6 | mittel | ✅ v0.5.0 |
| Wortverbot (151 Karten, 60 s) | 4+ | mittel | ✅ v0.5.0 |
| Buzzer-Quiz (Reaktion) | 2–8 | klein | geplant |
| Montagsmaler-Extra / Stille Post | 3–8 | groß | Idee |

Hinweis zu Namen: bewusst keine Markennamen (kein UNO®, kein Tabu®, kein Connect 4) – eigene Bezeichnungen, eigene Fragen/Karten.
