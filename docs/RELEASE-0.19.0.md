# Release 0.19.0 – Checkliste

> **VERÖFFENTLICHT am 2026-11-30.** Die Entwicklung läuft danach auf dem Branch
> `dev-0.20.0` mit der Version `0.19.0.1`.

Diese Datei enthält den Stand des Release 0.19.0 und alles, was beim Veröffentlichen
zu tun war. Sie liegt im Repository, damit der Ablauf auch nach einer Verdichtung des
Chats nachvollziehbar bleibt.

## Stand

| Punkt | Stand |
|---|---|
| Branch | `dev-0.19.0` (in `main` gemergt) |
| Version im User-Script | `0.19.0` |
| Release-Commit | `chore(release): prepare the version 0.19.0` (`72b2630`) auf `dev-0.19.0` |
| `main` | aktualisiert (Merge-Commit `3890b2a`, `Merge branch 'dev-0.19.0' into main`, danach `chore(verify): move the settings UI baseline to 0.19.0` `5eb745a`) |
| Doku-Commit | `docs(handover): update the state after the release of 0.19.0` (der Commit mit dieser Datei) |
| Datenbank | Version 5 (unverändert – kein neues Feld) |
| Einstellungen | 76 (`scripts/check_settings_keys.js`) |
| Changelog | **ein** Eintrag für 0.19.0; er ersetzt die Einträge der Patch-Versionen `0.18.0.1` bis `0.18.0.4` |
| Verifikationen | 21 Skripte (`npm run verify`), alle grün; `npm run check` grün (0 Warnungen) |

## Inhalt des Releases

Der Inhalt steht im Changelog-Eintrag `##### [2026-11-30] - Version 0.19.0` in
`README.md`. Die beiden Punkte:

* **„enthält nicht" (Minus)** in Suche und Keywords: `toaster -defekt`,
  `teekanne -"mit deckel"`, `toaster -/defekt|kaputt/i`. Ein Keyword oder eine Suche,
  die nur aus solchen Wörtern besteht, wird nicht ausgeführt.
* **Keyword in der Liste bearbeiten:** der Stift in der ersten Spalte einer Zeile der
  Keyword-Liste macht das Keyword zu einem Eingabefeld. Enter und ein Klick außerhalb
  speichern, Escape bricht ab. Das geänderte Keyword wird wie ein neues vorbereitet
  (Abkürzungen der Bedingungen ausgeschrieben, Kategoriename vervollständigt). Ein
  geleertes oder bereits vorhandenes Keyword wird entfernt.

## Besonderheit: Baseline der Settings-UI

Der Release verschiebt die Baseline von `scripts/verify/verify_settings_ui.js` auf
den Release-Stand, weil die Keyword-Liste die neue Spalte mit dem Stift bekommt (das
ist eine gewollte Änderung des DOM). Dabei wurde die Liste der alten Funktionsnamen
(`OLD_NAMES`) auf die Funktionen des Release-Stands erweitert: die Baseline davor
(`1e6b6e9`) enthielt noch die alte, nicht aufgeteilte Implementierung, so dass die
alten Namen nur `createSettingsMenuElement` und
`createSettingsKeywordsTableElement` umfassten.

**Wichtig:** Die Baseline wird mit `npm run verify:baseline` **nicht** auf einen
Commit gesetzt, der vor dem Release liegt, wenn die Verifikation eine gewollte
Änderung prüfen soll. `npm run verify:baseline` setzt **alle** Baselines auf HEAD –
für einen einzelnen Eintrag wurde `scripts/verify/baselines.json` deshalb von Hand
angepasst (nur `verify_settings_ui.js`).

## Schritt 1: Release-Commit auf dem Entwicklungsbranch

```bash
cd /home/wf/AmazonVineExplorer
# In VineExplorer.user.js die Version auf 0.19.0 setzen
# In README.md die Eintraege 0.18.0.1 bis 0.18.0.4 zu EINEM Eintrag 0.19.0 zusammenfassen
# In docs/STAND.md die Zeile der Version auf den Release setzen
git commit -m "chore(release): prepare the version 0.19.0"
git push origin dev-0.19.0
```

## Schritt 2: `main` aktualisieren (erst nach ausdrücklicher Freigabe)

```bash
cd /home/wf/AmazonVineExplorer
git checkout main
git merge --no-ff dev-0.19.0 -m "Merge branch 'dev-0.19.0' into main"
npm run check && npm run verify
git push origin main
```

`main` ist die ausgelieferte Version – der Push ist eine Veröffentlichung und
braucht eine ausdrückliche Freigabe (siehe `AGENTS.md`).

Kontrolle nach dem Push:

```bash
curl -sS https://raw.githubusercontent.com/deburau/AmazonVineExplorer/main/VineExplorer.user.js | grep -m1 "@version"
# => // @version      0.19.0
```

## Schritt 3: Projektdoku nachziehen

```bash
# HANDOVER.md: Branch dev-0.19.0 -> dev-0.20.0, Release 0.19.0, neuer Merge-Commit
# docs/STAND.md:  Version 0.19.0 als veröffentlicht markieren
# docs/RELEASE-0.19.0.md: diese Datei
git commit -m "docs(handover): update the state after the release of 0.19.0"
git push origin main
```

## Schritt 4: Neuer Entwicklungsbranch

```bash
git checkout -b dev-0.20.0 main
```

Danach in `VineExplorer.user.js` die Version auf `0.19.0.1` setzen und einen
Changelog-Eintrag `##### [YYYY-MM-DD] - Version 0.19.0.1` anlegen:

> The development continues on the branch `dev-0.20.0`, the version was raised
> to prepare the next release.

```bash
git commit -m "chore(release): raise the version to 0.19.0.1"
git push origin dev-0.20.0
```

## Was das Release **nicht** enthält

* Die Vorsorge gegen eine Kontosperre (zu viele Detail-Requests) und die Reduktion der
  Schreib-/Loglast bleiben **entschieden bzw. zurückgestellt** (siehe `docs/STAND.md`,
  „Entschieden / zurückgestellt").
* `fixProductImageUrl()` ist weiterhin **nicht** null-sicher; die neuen Aufrufstellen
  prüfen `data_img_url` selbst. Ein eigener kleiner Fix steht noch aus.
