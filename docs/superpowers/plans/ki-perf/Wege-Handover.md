# Übergabe: Paket WEGE

Stand 18.12.2026, Branch `perf/wege` (von `origin/main` d98c4a61), Worktree `../frontline-wege`. Bericht: `Wege.md` (Abschnitt 8 = Phase 2).

## Stand

- **Phase 1 (Ursache) fertig.** **Phase 2 (A1 + A2 in `js/render/citylayer.js`) fertig, gemessen, getestet, gepusht.** Nichts gemergt, nicht released, nichts nach `main`.
- Daniel hat A1 + A2 freigegeben (Ausnahme von „nur `js/render3d/**`“, nur diese Datei).

## Ergebnis

- Der erste `paint` nach einer Straßenänderung kostet 4–5 ms statt 25–34 ms; kein `ways3d.update` mehr über 16,7 ms (vorher 1,0–3,6 je Minute); größter `update` 5–8 ms statt 25–34 ms.
- Boden-Kacheln **bit-gleich** (170 Prüfsummen, 0 Abweichungen), Pfade gleich (60 Stände), Gleichheitstest mit Mutationsprüfung grün.
- Ziel „CPU-teure Bilder ≤ 1 je Minute“ **nicht** erreicht (3,2–7,8 je Minute, vorher 5,0–13,2): Rest ist Neuaufbau der statischen Stadt-Schicht (`rebuildTown`) und Stadt-KI → Nachfolger „Static-Cache“.

## Offen für Daniel

- Fotos ansehen (`../wege-fotos`, 55 Stück, vor/nach je Szene; Beispielpaar im Repo `wege-skripte/foto-beispiel/`).
- Entscheiden: mergen (`git pull origin main`, `npm run release`, `npm test` unter Linux/CI; Windows hat 9 bekannte CRLF-Rote), Nachfolger „Static-Cache/rebuildTown“, Nebenbefund „Stadtgrund“ (`drawCityGround` jedes Bild).
- `docs/index/render-b-g.md` ist von Hand ergänzt (Generator unter Windows kaputt); CI soll `npm run index` prüfen.

## Wiederholen

```sh
export NODE_PATH=C:/Users/daniel/pw/node_modules
S=docs/superpowers/plans/ki-perf/wege-skripte
git worktree add --detach ../frontline-wege-vor a9f98d95      # alter Stand
bash $S/messreihe-wege.sh <Wurzel-vorher> <Wurzel-nachher> <Ausgabeordner>   # ≈ 55 min, Fenster sichtbar, Rechner ruhig
node $S/auswerten-reihe.mjs <Ausgabeordner>
node $S/kacheln-hash.mjs <aus.json>      # je Stand im Wurzelordner; dann: node $S/kacheln-hash.mjs --vergleich vor.json nach.json
node $S/fotos-wege.mjs <Ordner> vor|nach; node $S/diff-fotos.mjs <Ordner>
```

## Hinweise

- `npm test` startet unter Windows nicht (ESM-Pfad in `tools/runtests.mjs`); `node --test test/*.test.js`: 1826 grün, 9 rot (alle auch auf dem alten Stand rot, CRLF).
- Commits mit `-c user.email=…@users.noreply.github.com` (GitHub lehnt die private Adresse ab).
- Browser-Stall ~120 s nach dem Laden (einmal 1,2 s Bild) liegt im Browser, nicht im Spielcode.
- Heap-Profil: Intervall 16 KiB (1 KiB hängt).
