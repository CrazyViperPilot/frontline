# Integration – Bericht

Zusammenführung der fertigen Performance-Pakete auf `perf/integration`, Ergebnisgleichheit gegen `origin/main` und erster Messvergleich. Keine neuen Optimierungen.

## Enthaltene Branches

Basis: `origin/main` (`3cc57563`). Alle Merges mit `git merge --no-ff` in der vorgegebenen Reihenfolge; je Branch ein eigener Merge-Commit. Kein `perf/darstellung` und kein `perf/transport-check` (nur Doku).

| Nr. | Branch | Paket-Commit | Merge-Commit | Enthält |
|---:|---|---|---|---|
| 1 | `perf/takt` | `b9b271c1` | `f1387bb1` | Browser-Taktmodus, Messwerkzeuge, `test/takt.test.js` |
| 2 | `perf/schnitt` | `760b15e5` | `4bdb5af6` | `perf/schutz` + `perf/gedaechtnis` + Phasen `P4`/`P5` |
| 3 | `perf/transport-p21` | `036996b7` | `2baad6ff` | Vollaufbau Straßentransport `P2.1` |
| 4 | `perf/hud` | `d5c7216a` | `fe62adc1` | Diff-Guards Kopfleiste |
| 5 | `perf/sicht` | `166590de` | `82e4cd4b` | Sicht-Messwerkzeug, `test/sicht-gleich.test.js` |

## Gelöste Konflikte

**Keine.** Alle fünf Merges liefen konfliktfrei durch (`ort`). Es gab keine Konflikte in Doku/Index, `js/ai/CLAUDE.md`, `test/CLAUDE.md`, `docs/testen.md` oder `sw.js`; `CACHE_VERSION` blieb unverändert (`frontline-v451`), `js/version.js` und `docs/changelog.md` unberührt. `npm run docs` war nach keinem Merge nötig, weil `npm run test:quick` jeweils grün war.

## Testergebnisse je Schritt

| Nach Merge | Prüfungen | Ergebnis |
|---|---|---|
| 1 `perf/takt` | `node --test --test-reporter=dot test/takt.test.js`; `npm run test:quick` | 2/2 grün; 49/49 grün |
| 2 `perf/schnitt` | `test/ki-ablauf.test.js` + `test/ki-ablauf-spur.test.js` + `test/ki-gedaechtnis.test.js`; `npm run test:quick` | 19/19 grün; 49/49 grün |
| 3 `perf/transport-p21` | Schutz-Tests (19/19); `test/transport.test.js` + `test/roads.test.js` + `test/save.test.js`; `npm run test:quick` | 19/19 grün; 23/23 grün; 49/49 grün |
| 4 `perf/hud` | `test/hud-diff.test.js`; `npm run test:quick` | 2/2 grün; 49/49 grün |
| 5 `perf/sicht` | `test/sicht-gleich.test.js`; `npm run test:quick` | 1/1 grün; 49/49 grün |
| Abschluss | `npm test` (alle, auch `[langsam]`) | **1581 Tests: 1571 bestanden, 10 übersprungen, 0 Fehler**, Exit 0, 157,1 s Wandzeit |

Der Vollauf`npm test` lief vollständig in einem Aufruf durch. Der Slow-Reporter meldete nur Hinweise für bestehende Tests ohne `[langsam]` über 5 s (u. a. `replay`, `sicht-gleich` mit 5,9 s), keine Fehler. Schwellen- oder Referenzwerte wurden nicht angepasst.

## Ergebnisgleichheit gegen `origin/main` (`metrics`/`econ`)

Vergleich auf `perf/integration` und einem zweiten, getrennten Worktree auf `origin/main` (`3cc57563`), nacheinander.

- **`npm run metrics`:** inhaltlich identisch. `diff` zeigt ausschließlich die Laufzeitangabe im Kopf (`11 s` auf `main`, `10 s` auf Integration). Alle Seed-, Strategie- und Summenzeilen gleich.
- **`npm run econ`:** byteweise identisch (`diff` ohne Ausgabe, Exit 0; Seeds 3,7,11, 25 min, klassisch, normal, Baugebiet an).

Keine Abweichung, daher kein Stopp.

## Messvergleich `browser` Minute 20–30 (`main` → Integration)

Befehl je Stand und Lauf: `node tools/f6-simbench.mjs browser --seeds 3,7,11 --from 20 --to 30 --json`. Auf `origin/main` fehlt der Modus `browser`; dort wurden im temporären Referenz-Worktree ausschließlich `tools/f6-takt.mjs` und `tools/f6-simbench.mjs` aus `origin/perf/takt` ausgecheckt (nicht committet, Worktree danach entfernt). Je Stand 3 Läufe, ausschließlich nacheinander; Median je Seed und Kennzahl.

Optionen: Eroberung, 4 KIs Normal, Fluss und Forschung an, Baugebietsregeln aus, Wetter aus; Vorspulen 10 min (`stressMin 10`); Fenster Ticks 24001–36000 (12 000 Ticks je Seed); Schwelle 16,7 ms.

### stateSum-Prüfsummen

Alle Prüfsummen sind über alle 3 Läufe beider Stände identisch:

| Seed | Tick 0 | Tick 12000 | Tick 24000 | Tick 36000 |
|---:|---|---|---|---|
| 3 | `90dc7c1e090b` | `95526440ffb4` | `b93bd6141dc1` | `9f086a5efcd2` |
| 7 | `bd7548dc90aa` | `4a34241f39b9` | `d076ea026956` | `174f7d5c74d8` |
| 11 | `d73896c41e66` | `028296eef8f7` | `973a6a940fc9` | `6d51c3ed564f` |

### Median je Seed (main → Integration, Veränderung in %)

Werte in ms; `Ticks > 16,7 ms` als Anzahl. Median über 3 Läufe je Stand.

#### Seed 3

| Abschnitt | Mittel | p95 | p99 | Maximum | Ticks > 16,7 ms |
|---|---|---|---|---|---|
| Gesamt | 3,055 → 2,951 (-3,4 %) | 4,697 → 4,429 (-5,7 %) | 10,742 → 8,761 (-18,4 %) | 17,743 → 19,924 (+12,3 %) | 2 → 1 (-50,0 %) |
| Simulation | 2,801 → 2,715 (-3,1 %) | 3,648 → 3,465 (-5,0 %) | 4,765 → 4,603 (-3,4 %) | 10,998 → 10,762 (-2,2 %) | 0 → 0 (0,0 %) |
| KI Team 0 | 0,050 → 0,044 (-10,7 %) | 0,001 → 0,001 (+42,5 %) | 1,789 → 1,677 (-6,3 %) | 7,781 → 6,348 (-18,4 %) | 0 → 0 (0,0 %) |
| KI Team 1 | 0,040 → 0,035 (-11,6 %) | 0,001 → 0,001 (+9,8 %) | 1,308 → 1,194 (-8,7 %) | 6,057 → 4,822 (-20,4 %) | 0 → 0 (0,0 %) |
| KI Team 2 | 0,117 → 0,114 (-2,5 %) | 0,000 → 0,000 (+46,3 %) | 2,602 → 2,560 (-1,6 %) | 13,304 → 14,541 (+9,3 %) | 0 → 0 (0,0 %) |
| KI Team 3 | 0,046 → 0,041 (-10,1 %) | 0,000 → 0,001 (+81,0 %) | 1,542 → 1,443 (-6,4 %) | 9,827 → 9,548 (-2,8 %) | 0 → 0 (0,0 %) |

#### Seed 7

| Abschnitt | Mittel | p95 | p99 | Maximum | Ticks > 16,7 ms |
|---|---|---|---|---|---|
| Gesamt | 3,272 → 3,057 (-6,6 %) | 5,379 → 4,931 (-8,3 %) | 8,133 → 6,929 (-14,8 %) | 25,809 → 21,512 (-16,6 %) | 5 → 2 (-60,0 %) |
| Simulation | 3,073 → 2,898 (-5,7 %) | 4,281 → 3,831 (-10,5 %) | 5,604 → 5,029 (-10,3 %) | 9,181 → 8,827 (-3,9 %) | 0 → 0 (0,0 %) |
| KI Team 0 | 0,056 → 0,047 (-15,9 %) | 0,000 → 0,001 (+174,8 %) | 1,761 → 1,707 (-3,1 %) | 16,120 → 12,912 (-19,9 %) | 0 → 0 (0,0 %) |
| KI Team 1 | 0,041 → 0,033 (-20,8 %) | 0,000 → 0,001 (+15,9 %) | 1,100 → 1,010 (-8,1 %) | 22,033 → 17,992 (-18,3 %) | 1 → 1 (+0,0 %) |
| KI Team 2 | 0,053 → 0,044 (-17,1 %) | 0,000 → 0,000 (+125,5 %) | 1,511 → 1,403 (-7,1 %) | 11,207 → 7,166 (-36,1 %) | 0 → 0 (0,0 %) |
| KI Team 3 | 0,042 → 0,034 (-19,1 %) | 0,000 → 0,000 (+151,8 %) | 1,198 → 1,146 (-4,4 %) | 9,077 → 5,998 (-33,9 %) | 0 → 0 (0,0 %) |

#### Seed 11

| Abschnitt | Mittel | p95 | p99 | Maximum | Ticks > 16,7 ms |
|---|---|---|---|---|---|
| Gesamt | 3,076 → 2,905 (-5,6 %) | 4,983 → 4,592 (-7,8 %) | 7,862 → 6,694 (-14,9 %) | 18,821 → 14,581 (-22,5 %) | 3 → 0 (-100,0 %) |
| Simulation | 2,892 → 2,755 (-4,7 %) | 4,038 → 3,644 (-9,8 %) | 5,084 → 4,388 (-13,7 %) | 7,540 → 6,698 (-11,2 %) | 0 → 0 (0,0 %) |
| KI Team 0 | 0,056 → 0,048 (-13,7 %) | 0,001 → 0,001 (+94,0 %) | 1,770 → 1,674 (-5,4 %) | 11,072 → 10,204 (-7,8 %) | 0 → 0 (0,0 %) |
| KI Team 1 | 0,049 → 0,039 (-20,2 %) | 0,000 → 0,001 (+23,0 %) | 1,321 → 1,257 (-4,9 %) | 12,188 → 7,372 (-39,5 %) | 0 → 0 (0,0 %) |
| KI Team 2 | 0,039 → 0,031 (-21,0 %) | 0,000 → 0,000 (+87,4 %) | 1,022 → 0,963 (-5,7 %) | 14,080 → 10,494 (-25,5 %) | 0 → 0 (0,0 %) |
| KI Team 3 | 0,039 → 0,030 (-21,7 %) | 0,000 → 0,000 (+135,5 %) | 1,031 → 0,947 (-8,1 %) | 14,237 → 10,477 (-26,4 %) | 0 → 0 (0,0 %) |

### Rohwerte je Lauf

Je Zelle `Mittel / p95 / p99 / Maximum / Ticks > 16,7 ms` in ms bzw. Anzahl.

#### main

| Seed | Lauf | Gesamt | Simulation | KI Team 0 | KI Team 1 | KI Team 2 | KI Team 3 |
|---:|---:|---|---|---|---|---|---|
| 3 | 1 | 2.898/4.346/9.851/17.743/2 | 2.662/3.426/4.436/9.850/0 | 0.046/0.001/1.639/7.392/0 | 0.037/0.000/1.206/5.567/0 | 0.110/0.000/2.415/12.046/0 | 0.043/0.000/1.441/9.384/0 |
| 3 | 2 | 3.055/4.697/10.742/17.954/3 | 2.801/3.648/4.765/10.998/0 | 0.050/0.001/1.789/7.781/0 | 0.040/0.001/1.308/6.144/0 | 0.117/0.000/2.602/13.304/0 | 0.046/0.000/1.542/9.827/0 |
| 3 | 3 | 3.181/4.987/11.602/17.287/2 | 2.926/3.936/5.320/15.264/0 | 0.050/0.001/1.804/8.080/0 | 0.040/0.001/1.313/6.057/0 | 0.117/0.000/2.805/13.916/0 | 0.047/0.000/1.585/9.981/0 |
| 7 | 1 | 3.102/4.944/7.497/24.345/2 | 2.922/3.910/5.158/8.641/0 | 0.052/0.000/1.609/15.064/0 | 0.038/0.000/1.006/20.851/1 | 0.050/0.000/1.382/11.271/0 | 0.039/0.000/1.099/8.600/0 |
| 7 | 2 | 3.272/5.468/8.651/26.110/5 | 3.073/4.407/6.133/15.747/0 | 0.057/0.001/1.768/18.432/1 | 0.042/0.000/1.113/22.531/1 | 0.054/0.000/1.511/11.207/0 | 0.043/0.000/1.207/10.487/0 |
| 7 | 3 | 3.320/5.379/8.133/25.809/5 | 3.126/4.281/5.604/9.181/0 | 0.056/0.000/1.761/16.120/0 | 0.041/0.000/1.100/22.033/1 | 0.053/0.000/1.532/11.056/0 | 0.042/0.000/1.198/9.077/0 |
| 11 | 1 | 2.985/4.750/7.529/19.311/2 | 2.810/3.827/4.804/7.388/0 | 0.053/0.000/1.672/10.991/0 | 0.046/0.000/1.211/11.454/0 | 0.037/0.000/0.942/13.371/0 | 0.037/0.000/0.949/14.872/0 |
| 11 | 2 | 3.076/4.983/7.862/18.821/3 | 2.892/4.038/5.084/7.540/0 | 0.056/0.001/1.770/11.072/0 | 0.049/0.000/1.321/12.882/0 | 0.039/0.000/1.022/14.306/0 | 0.039/0.000/1.031/14.081/0 |
| 11 | 3 | 3.217/5.249/8.617/18.701/3 | 3.030/4.380/5.626/13.180/0 | 0.057/0.001/1.777/11.323/0 | 0.050/0.000/1.367/12.188/0 | 0.040/0.000/1.023/14.080/0 | 0.039/0.000/1.031/14.237/0 |

#### Integration

| Seed | Lauf | Gesamt | Simulation | KI Team 0 | KI Team 1 | KI Team 2 | KI Team 3 |
|---:|---:|---|---|---|---|---|---|
| 3 | 1 | 2.995/4.489/8.761/20.314/1 | 2.758/3.558/4.676/10.991/0 | 0.044/0.001/1.685/6.691/0 | 0.035/0.001/1.194/5.345/0 | 0.114/0.000/2.560/14.541/0 | 0.041/0.001/1.462/9.548/0 |
| 3 | 2 | 2.951/4.429/8.997/19.924/2 | 2.715/3.465/4.603/10.271/0 | 0.045/0.001/1.677/6.053/0 | 0.035/0.001/1.228/4.822/0 | 0.114/0.001/2.596/14.647/0 | 0.041/0.001/1.443/9.851/0 |
| 3 | 3 | 2.830/4.218/8.673/16.374/0 | 2.607/3.297/4.409/10.762/0 | 0.042/0.001/1.551/6.348/0 | 0.033/0.001/1.105/4.596/0 | 0.108/0.000/2.399/11.549/0 | 0.039/0.001/1.372/8.924/0 |
| 7 | 1 | 3.057/4.931/6.927/21.334/2 | 2.898/3.831/5.019/8.827/0 | 0.047/0.001/1.707/12.912/0 | 0.033/0.001/0.998/17.806/1 | 0.044/0.000/1.384/7.166/0 | 0.034/0.000/1.130/5.603/0 |
| 7 | 2 | 3.874/7.443/11.156/62.160/14 | 3.677/7.050/8.858/18.428/3 | 0.057/0.002/1.862/14.514/0 | 0.042/0.001/1.166/54.550/1 | 0.054/0.001/1.755/8.550/0 | 0.042/0.000/1.338/10.705/0 |
| 7 | 3 | 3.045/4.919/6.929/21.512/1 | 2.887/3.819/5.029/8.744/0 | 0.047/0.001/1.618/12.281/0 | 0.032/0.000/1.010/17.992/1 | 0.044/0.000/1.403/6.719/0 | 0.034/0.001/1.146/5.998/0 |
| 11 | 1 | 2.905/4.592/6.694/14.991/0 | 2.755/3.644/4.388/6.852/0 | 0.049/0.001/1.674/10.429/0 | 0.039/0.001/1.257/7.378/0 | 0.031/0.000/0.963/10.933/0 | 0.030/0.000/0.947/10.081/0 |
| 11 | 2 | 2.993/4.707/6.855/14.581/0 | 2.842/3.747/4.577/6.698/0 | 0.048/0.001/1.696/10.204/0 | 0.040/0.001/1.313/7.372/0 | 0.031/0.001/0.980/10.494/0 | 0.031/0.000/0.959/10.477/0 |
| 11 | 3 | 2.855/4.485/6.363/13.987/0 | 2.712/3.552/4.275/6.433/0 | 0.046/0.001/1.609/9.507/0 | 0.037/0.000/1.180/7.147/0 | 0.030/0.000/0.930/10.224/0 | 0.030/0.000/0.925/10.650/0 |

Hinweis: Integration-Lauf 2, Seed 7 zeigt einen deutlichen Ausreißer (Gesamt-Mittel 3,874 ms, Max 62,160 ms, 14 Ticks > 16,7 ms; Simulation 3,677 ms). Er wirkt sich auf den Median nicht bestimmend aus; die übrigen Läufe lagen im erwarteten Bereich. Ursache nicht untersucht (keine Optimierung, keine Diagnose Teil dieses Pakets).

### Kernaussagen

- **Gesamt-Mittel** sinkt je Seed um 3,4 % (Seed 3), 6,6 % (Seed 7) und 5,6 % (Seed 11); **Simulation-Mittel** um 3,1 %, 5,7 % und 4,7 %.
- **p99 Gesamt** sinkt um 18,4 %, 14,8 % und 14,9 %; **KI-Mittel** je Team sinkt in allen Seeds um rund 2,5 % bis 21,7 %.
- **Ticks > 16,7 ms (Gesamt)** Median: Seed 3 `2 → 1`, Seed 7 `5 → 2`, Seed 11 `3 → 0`.
- **KI-Maximum** (Median je Team/Seed): in fast allen Fällen niedriger; einzige Erhöhung Seed 3 Team 2 (`13,304 → 14,541 ms`).
- **p95 der KI-Teams** liegt wegen vieler nahezu leerer Aufrufe im Bereich < 0,002 ms; prozentuale Änderungen dort sind wegen Rundung auf 0,001 ms nicht aussagekräftig (in der Tabelle mitgeführt).

## Umgebung

- Linux `6.6.87.2-microsoft-standard-WSL2`, x86_64 (WSL2)
- CPU: AMD Ryzen 7 7700X 8-Core Processor (16 logische CPUs)
- Arbeitsspeicher: 15 GiB
- Node `v24.16.0`, V8 `13.6.233.17-node.49`, npm `11.13.0`
- Hinweis zur Ruhe: Unmittelbar vor den Prüfläufen war kein fremder Node-/Messprozess aktiv, Lastavg. ca. 1,0. Eine ausdrückliche mündliche Rückfrage bei Daniel war im nicht-interaktiven Ablauf nicht möglich; die Läufe wurden sequenziell und ohne parallele eigene Last ausgeführt. Der Lauf 2 auf Integration (Seed 7) war dennoch auffällig (siehe Hinweis).

## Nicht ausgeführte Prüfungen

- Kein `npm run smoke`, kein Browser-Rundgang, keine Browser-/GPU-Messung (reine Node-Messung).
- Kein `npm run test:fast`/`test:langsam` getrennt nötig: `npm test` lief vollständig in einem Aufruf durch (157,1 s).
- Kein `npm run docs` und kein `npm run index` nötig: `test:quick` und `npm test` waren ohne Neuerzeugung grün.
- Kein `npm run release`, keine Versions-/Cache-Änderung, kein Push auf `main`, kein Force-Push.
- Keine Ursachenanalyse des Ausreißers Integration-Lauf 2/Seed 7.

---

## Integration 2

Aufnahme der fertigen Pakete `perf/stadt-b` und `perf/stadt-c` auf den bestehenden Integrationsstand `perf/integration` (`72060816`), Prüfung der Ergebnisgleichheit gegen `72060816` und Messvergleich alt → neu auf derselben Maschine. Keine neuen Optimierungen.

### Enthaltene Branches

Basis: `perf/integration` (`72060816`). Beide Branches basieren auf `perf/schnitt` (`760b15e5`, bereits in `perf/integration` enthalten); je Branch ein eigener Merge-Commit mit `git merge --no-ff` in der vorgegebenen Reihenfolge, nach jedem Merge nach `origin/perf/integration` gepusht.

| Nr. | Branch | Paket-Commit | Merge-Commit | Enthält |
|---:|---|---|---|---|
| 6 | `perf/stadt-b` | `80217e09` | `41b74052` | `enemyNear`/`stampDisc`-Optimierung, Zellprüfungs-Allokationen (`cells.js`, `roadnet.js`), `test/zellpruefung-gleich.test.js`, `tools/ki-profil.mjs` |
| 7 | `perf/stadt-c` | `d3e36d03` | `048cdd2b` | `putDepot`-Deduplizierung/`netDist`, doppelte Wegsuchen, `parkSite` ohne Closures, `outletsOf`-Takt-Cache, `grow`/`need`-Takt-Cache |

### Gelöste Konflikte

**Keine.** Beide Merges liefen konfliktfrei durch (`ort`). Es gab keine Konflikte in `js/`, Doku, Index, Tests oder Werkzeugen (`tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs`). `CACHE_VERSION`, `js/version.js` und `docs/changelog.md` blieben unberührt. `npm run docs` war nicht nötig (`npm run test:quick` war jeweils grün).

### Testergebnisse

| Schritt | Prüfungen | Ergebnis |
|---|---|---|
| Nach Merge 6 (`perf/stadt-b`) | `node --test --test-reporter=dot test/zellpruefung-gleich.test.js test/ki-ablauf.test.js test/ki-ablauf-spur.test.js`; `npm run test:quick` | 20/20 grün; 49/49 grün |
| Nach Merge 7 (`perf/stadt-c`) | `test/zellpruefung-gleich.test.js` + `test/ki-ablauf.test.js` + `test/ki-ablauf-spur.test.js` + `test/ki-gedaechtnis.test.js` + `test/golden.test.js` + `test/save.test.js`; `npm run test:quick` | 42/42 grün; 49/49 grün |
| Abschluss (vollständig) | `npm test` lief auf der 4-Kern-VM nach 10 min ins Befehlszeitlimit (ohne Fehler bis dahin), daher aufgeteilt in `npm run test:fast -- --test-reporter=dot` und `npm run test:langsam -- --test-reporter=dot` | **`test:fast`: 1510 Tests, 0 Fehler, Exit 0**; **`test:langsam`: 91 Tests, 0 Fehler, Exit 0** |

Schwellen- und Referenzwerte wurden nicht angepasst.

### Ergebnisgleichheit gegen `72060816` (`metrics`/`econ`)

Vergleich auf dem neuen Integrationsstand (`048cdd2b`) und einem getrennten Referenz-Worktree (`../frontline-int-ref` auf `72060816`, danach entfernt), nacheinander:

- **`npm run metrics`:** inhaltlich identisch. `diff` zeigt ausschließlich die Laufzeitangabe im Kopf (`36 s` alt → `35 s` neu). Alle Seed-, Strategie-, Summen- und Abdeckungszeilen gleich.
- **`npm run econ`:** byteweise identisch (`diff` ohne Ausgabe, Exit 0).

### `stateSum`-Prüftabelle

#### `tools/ki-profil.mjs` (`stress` und `natur`, Ticks 24000 / 30000 / 36000)

Alle 18 Prüfsummen stimmen bitgenau mit `Stadt-B.md` (§4) und `Profil-Handover.md` (§2) sowie über alle Läufe alt (`72060816`) und neu (`048cdd2b`) überein:

| Seed | Modus | Tick 24000 (`min20`) | Tick 30000 (`min25`) | Tick 36000 (`min30`) | Abgleich |
|---:|---|---|---|---|---|
| 3 | `natur` | `6ca642eff572` | `74e8b429e6b2` | `f25fc3d45176` | identisch (Handover = alt = neu) |
| 7 | `natur` | `d0f9e70d72d4` | `4639b1df16fb` | `db3c64cf463e` | identisch (Handover = alt = neu) |
| 11 | `natur` | `971016a07d72` | `58c73f956e0d` | `6ec459856620` | identisch (Handover = alt = neu) |
| 3 | `stress` | `c7738df271bc` | `a71a9f92554f` | `ec3a32fc2972` | identisch (Handover = neu) |
| 7 | `stress` | `8a2ebfcbf7b0` | `0f11243f7c0f` | `0153a0d83de9` | identisch (Handover = neu) |
| 11 | `stress` | `7546e49dcf54` | `daa27e84dcaf` | `a207dd3df7ac` | identisch (Handover = neu) |

#### `tools/f6-simbench.mjs browser` (Ticks 0 / 12000 / 24000 / 36000)

Alle 12 Prüfsummen über alle 3 Läufe beider Stände identisch mit Integration 1:

| Seed | Tick 0 | Tick 12000 | Tick 24000 | Tick 36000 |
|---:|---|---|---|---|
| 3 | `90dc7c1e090b` | `95526440ffb4` | `b93bd6141dc1` | `9f086a5efcd2` |
| 7 | `bd7548dc90aa` | `4a34241f39b9` | `d076ea026956` | `174f7d5c74d8` |
| 11 | `d73896c41e66` | `028296eef8f7` | `973a6a940fc9` | `6d51c3ed564f` |

### Messvergleich alt (`72060816`) → neu (`048cdd2b`)

Alle Läufe strikt sequenziell auf derselben Maschine (alt und neu im Wechsel, je 3 Läufe, Median). Auf dem Referenz-Worktree `72060816` wurde `tools/ki-profil.mjs` ausschließlich temporär hineinkopiert (nicht committet, Worktree danach entfernt). Hinweis: Cloud-VM-Werte sind **nicht** mit Daniels Rechner aus Integration 1 vergleichbar, sondern nur **alt gegen neu** auf dieser Maschine.

#### `ki-profil` Modus `natur` (`buildRules=true`, `--level raw`, Minute 20–30, Median über 3 Läufe)

Befehl je Seed und Lauf: `node tools/ki-profil.mjs node --seed 3|7|11 --mode natur --level raw`. Werte für `aiCityThinkOuter` (`ai.update` mit `aiCity`) in ms; `> 16,7 ms` gibt `outerSpikesOver16` über alle KI-Denkschritte (`n = 1200`) an (in Klammern: Anteil an `n = 1200` sowie, sofern `≤ 30`, reine `aiCity`-Schritte aus `outerSpikesTop`).

| Seed | `n` (`aiCity`) | Mittel (ms) | p95 (ms) | p99 (ms) | Max (ms) | `> 16,7 ms` (Anteil an 1200 Denkschritten) |
|---:|---:|---|---|---|---|---|
| 3 | 359 | 10,98 → **8,12** (−26,1 %) | 17,72 → **14,19** (−19,9 %) | 20,55 → **17,52** (−14,8 %) | 23,16 → **22,96** (−0,9 %) | 30 (2,5 %) → **9 (0,8 %)** *(nur `aiCity`: 27 → 6 von 359 = 7,5 % → 1,7 %)* |
| 7 | 300 | 14,65 → **10,10** (−31,1 %) | 23,55 → **17,29** (−26,6 %) | 30,19 → **23,07** (−23,6 %) | 40,06 → **33,74** (−15,8 %) | 97 (8,1 %) → **20 (1,7 %)** *(nur `aiCity` neu: 19 von 300 = 6,3 %)* |
| 11 | 300 | 10,87 → **8,03** (−26,1 %) | 17,16 → **13,75** (−19,9 %) | 21,25 → **17,05** (−19,7 %) | 25,36 → **21,14** (−16,6 %) | 18 (1,5 %) → **6 (0,5 %)** *(nur `aiCity`: 17 → 5 von 300 = 5,7 % → 1,7 %)* |

Rohwerte je Lauf (`Mittel / p95 / p99 / Max / >16,7 ms / >25 ms`):

| Seed | Stand | Lauf 1 | Lauf 2 | Lauf 3 |
|---:|---|---|---|---|
| 3 | alt | 10,98 / 17,82 / 19,90 / 20,82 / 29 / 0 | 10,99 / 17,72 / 21,04 / 23,16 / 30 / 0 | 10,86 / 17,31 / 20,55 / 28,64 / 30 / 2 |
| 3 | neu | 8,05 / 13,96 / 17,64 / 23,62 / 8 / 0 | 8,12 / 14,40 / 17,52 / 20,52 / 11 / 0 | 8,26 / 14,19 / 17,30 / 22,96 / 9 / 0 |
| 7 | alt | 14,65 / 23,67 / 27,71 / 40,70 / 100 / 14 | 14,70 / 23,10 / 30,19 / 38,46 / 97 / 12 | 14,65 / 23,55 / 31,16 / 40,06 / 94 / 12 |
| 7 | neu | 10,14 / 17,29 / 23,07 / 32,80 / 20 / 4 | 9,95 / 17,86 / 23,69 / 33,74 / 21 / 2 | 10,10 / 16,83 / 22,39 / 34,48 / 19 / 3 |
| 11 | alt | 10,89 / 17,16 / 21,25 / 25,36 / 18 / 2 | 10,46 / 16,40 / 20,08 / 25,60 / 16 / 2 | 10,87 / 17,34 / 21,97 / 24,77 / 19 / 1 |
| 11 | neu | 8,01 / 13,68 / 16,98 / 21,14 / 6 / 1 | 8,03 / 13,75 / 17,05 / 18,69 / 5 / 1 | 8,16 / 14,02 / 18,49 / 27,42 / 6 / 2 |

#### `f6-simbench browser` (`buildRules=false`, Minute 20–30, Median über 3 Läufe)

Befehl je Seed und Lauf (einzeln je Seed aufgerufen wegen 10-min-Befehlslimit): `node tools/f6-simbench.mjs browser --seeds <3|7|11> --from 20 --to 30 --json`. Werte in ms bzw. Anzahl Ticks `> 16,7 ms` (Fenster 12 000 Ticks).

##### Seed 3

| Abschnitt | Mittel | p95 | p99 | Maximum | Ticks > 16,7 ms |
|---|---|---|---|---|---|
| Gesamt | 9,195 → 9,229 (+0,4 %) | 13,941 → 14,425 (+3,5 %) | 29,319 → **19,349** (−34,0 %) | 56,520 → **39,763** (−29,6 %) | 313 → **292** (−6,7 %) |
| Simulation | 8,484 → 8,709 (+2,7 %) | 10,895 → 11,286 (+3,6 %) | 14,947 → 15,676 (+4,9 %) | 35,937 → 32,586 (−9,3 %) | 49 → 80 (+63,3 %) |
| KI Team 0 | 0,136 → 0,139 (+2,2 %) | 0,002 → 0,003 (+42,7 %) | 4,922 → 5,049 (+2,6 %) | 21,037 → 22,165 (+5,4 %) | 3 → 3 (0,0 %) |
| KI Team 1 | 0,104 → 0,103 (−1,1 %) | 0,002 → 0,002 (+21,4 %) | 3,489 → 3,606 (+3,4 %) | 13,589 → 17,164 (+26,3 %) | 0 → 1 |
| KI Team 2 | 0,345 → **0,145** (−58,0 %) | 0,001 → 0,001 (+10,7 %) | 7,926 → **6,150** (−22,4 %) | 42,893 → **21,396** (−50,1 %) | 115 → **2** (−98,3 %) |
| KI Team 3 | 0,123 → 0,124 (+1,0 %) | 0,001 → 0,002 (+11,9 %) | 4,349 → 4,460 (+2,5 %) | 28,592 → 29,627 (+3,6 %) | 1 → 2 (+100,0 %) |

##### Seed 7

| Abschnitt | Mittel | p95 | p99 | Maximum | Ticks > 16,7 ms |
|---|---|---|---|---|---|
| Gesamt | 9,994 → 9,903 (−0,9 %) | 16,305 → 16,265 (−0,2 %) | 23,251 → 22,714 (−2,3 %) | 84,654 → **70,688** (−16,5 %) | 548 → **535** (−2,4 %) |
| Simulation | 9,463 → 9,374 (−0,9 %) | 12,854 → 12,503 (−2,7 %) | 17,406 → 16,892 (−3,0 %) | 33,376 → 33,300 (−0,2 %) | 149 → 127 (−14,8 %) |
| KI Team 0 | 0,161 → 0,161 (−0,5 %) | 0,003 → 0,003 (+4,2 %) | 5,737 → 5,729 (−0,1 %) | 59,871 → 56,326 (−5,9 %) | 17 → **12** (−29,4 %) |
| KI Team 1 | 0,109 → 0,105 (−3,1 %) | 0,002 → 0,002 (−2,1 %) | 3,280 → 3,292 (+0,4 %) | 58,754 → **52,380** (−10,8 %) | 5 → **3** (−40,0 %) |
| KI Team 2 | 0,144 → 0,144 (−0,1 %) | 0,002 → 0,002 (+1,6 %) | 4,800 → 4,820 (+0,4 %) | 22,934 → 22,123 (−3,5 %) | 14 → **8** (−42,9 %) |
| KI Team 3 | 0,111 → 0,110 (−1,0 %) | 0,002 → 0,002 (−2,2 %) | 3,703 → 3,624 (−2,1 %) | 17,476 → 17,199 (−1,6 %) | 3 → **2** (−33,3 %) |

##### Seed 11

| Abschnitt | Mittel | p95 | p99 | Maximum | Ticks > 16,7 ms |
|---|---|---|---|---|---|
| Gesamt | 9,413 → 9,279 (−1,4 %) | 15,188 → 14,807 (−2,5 %) | 22,191 → 21,307 (−4,0 %) | 78,150 → **67,951** (−13,1 %) | 378 → **339** (−10,3 %) |
| Simulation | 8,917 → 8,797 (−1,3 %) | 12,013 → 11,750 (−2,2 %) | 14,783 → 14,570 (−1,4 %) | 36,875 → 38,780 (+5,2 %) | 57 → 47 (−17,5 %) |
| KI Team 0 | 0,161 → 0,155 (−3,6 %) | 0,004 → 0,004 (−0,7 %) | 5,618 → 5,489 (−2,3 %) | 45,414 → 43,545 (−4,1 %) | 13 → **6** (−53,8 %) |
| KI Team 1 | 0,127 → 0,121 (−4,2 %) | 0,003 → 0,002 (−12,4 %) | 4,042 → 3,985 (−1,4 %) | 23,288 → 23,597 (+1,3 %) | 8 → **6** (−25,0 %) |
| KI Team 2 | 0,100 → 0,095 (−5,2 %) | 0,002 → 0,002 (−11,7 %) | 3,070 → 2,999 (−2,3 %) | 36,057 → **32,302** (−10,4 %) | 4 → **1** (−75,0 %) |
| KI Team 3 | 0,102 → 0,098 (−3,8 %) | 0,002 → 0,001 (−22,2 %) | 3,119 → 3,019 (−3,2 %) | 62,765 → **56,325** (−10,3 %) | 12 → **5** (−58,3 %) |

##### Kernaussagen Integration 2

- Im realen Spielmodus **`natur`** (`buildRules=true`) sinkt `aiCity` im Mittel um **26,1 % bis 31,1 %** und bei p95 um **19,9 % bis 26,6 %**; die Anzahl der KI-Denkschritte über 16,7 ms fällt von **30/97/18** auf **9/20/6** (Seed 3/7/11).
- Im Takt-Benchmark **`f6-simbench browser`** (`buildRules=false`) sinkt das **Gesamttick-Maximum** über alle drei Seeds deutlich (**−29,6 %**, **−16,5 %**, **−13,1 %**) und die Gesamtzahl der Ticks `> 16,7 ms` sinkt um **2,4 % bis 10,3 %**. Besonders ausgeprägt ist der `putDepot`-Gewinn auf Seed 3 Team 2 (KI-Mittel **−58,0 %**, Max **−50,1 %**, Ticks `> 16,7 ms` **115 → 2**).

### Umgebung (Integration 2)

- Linux `6.18.65`, x86_64 (Cloud-VM)
- CPU: Intel(R) Xeon(R) CPU @ 2.30GHz (4 logische CPUs)
- Arbeitsspeicher: 15 GiB
- Node `v22.23.5`, V8 `12.4.254.21-node.57`, npm `12.2.2`
- Hinweis: Die absoluten ms-Werte dieser 2,30-GHz-Cloud-VM liegen naturgemäß etwa 3× über Daniels Ryzen-7700X-Werten aus Integration 1; aussagekräftig ist ausschließlich der Vergleich **alt (`72060816`) gegen neu (`048cdd2b`)** auf derselben Maschine.

### Nicht ausgeführte Prüfungen (Integration 2)

- Kein `npm run smoke`, kein Browser-Rundgang, keine Browser-/GPU-Messung (reine Node-Messung).
- `npm test` lief als Einzelaufruf nach 10 min ins Befehlszeitlimit und wurde wie vorgegeben vollständig in `npm run test:fast` (1510 Tests) und `npm run test:langsam` (91 Tests) aufgeteilt.
- `f6-simbench browser` wurde wegen des 10-min-Befehlslimits einzeln je Seed (`--seeds 3`, `--seeds 7`, `--seeds 11`) statt gebündelt (`--seeds 3,7,11`) gestartet; Simulation und Auswertung je Seed sind identisch.
- Kein `npm run docs`, kein `npm run index`, kein `npm run release`, keine Versions-/Cache-Änderung, kein Push auf `main`, kein Force-Push.

---

## Integration 3

Aufnahme der fertigen Pakete `perf/stadt-a` und `perf/vorwaermen` auf den bestehenden Integrationsstand `perf/integration` (`b3812b26`), Prüfung der Ergebnisgleichheit gegen `b3812b26` und Messvergleich alt → neu auf derselben Maschine. Keine neuen Optimierungen.

### Enthaltene Branches

Basis: `perf/integration` (`b3812b26`). `perf/stadt-a` basiert auf `048cdd2b` (bereits in `perf/integration` enthalten); `perf/vorwaermen` basiert auf `origin/main` (`3cc57563`) über `perf/geraete` und `perf/bild` (Doku + `tools/ki-frames.mjs`, gewollt). Je Branch ein eigener Merge-Commit mit `git merge --no-ff` in der vorgegebenen Reihenfolge; nach `perf/vorwaermen` ein eigener Commit für den aktualisierten Symbol-Index (`npm run index`). Nach jedem Merge nach `origin/perf/integration` gepusht.

| Nr. | Branch | Paket-Commit | Merge-Commit | Enthält |
|---:|---|---|---|---|
| 8 | `perf/stadt-a` | `d37b0479` | `ef99c1a9` | Transportversion `c.trVer`/`c.trNoop` (`js/game/city/*`, `js/game/transport.js`), `test/transport-version.test.js` |
| 9 | `perf/vorwaermen` | `84d8f6b1` | `37bbae17` | Shader-/Material-Vorwärmen in `js/render3d/`, `tools/ki-frames.mjs`, `test/ki-frames.test.js` (inkl. `perf/geraete` und `perf/bild`) |
| – | Index-Nachzug | – | `f3db2bdc` | `Integration 3: Index` (`npm run index` für 5 Dateien unter `docs/index/render3d-*.md`) |

### Gelöste Konflikte

**Keine.** Beide Merges liefen konfliktfrei durch (`ort`). Es gab keine Konflikte in `js/`, Tests, `sw.js`, Doku oder Werkzeugen. `CACHE_VERSION`, `js/version.js` und `docs/changelog.md` blieben unberührt. Nach Merge 9 meldete `npm run test:quick` lediglich einen veralteten Symbol-Index (`docs/index/render3d-a-f.md`) wegen neuer Exporte aus `perf/vorwaermen`; `npm run index` behob dies als eigener Commit `f3db2bdc` (`Integration 3: Index`), danach war `test:quick` 49/49 grün. `npm run docs` war nicht nötig (`test/doctables.test.js` grün).

### Testergebnisse

| Schritt | Prüfungen | Ergebnis |
|---|---|---|
| Nach Merge 8 (`perf/stadt-a`) | `node --test --test-reporter=dot test/transport-version.test.js test/ki-ablauf.test.js test/ki-ablauf-spur.test.js test/transport.test.js test/save.test.js`; `npm run test:quick` | 45/45 grün; 49/49 grün |
| Nach Merge 9 (`perf/vorwaermen`) | `node --test --test-reporter=dot test/ki-frames.test.js` + alle 40 `render`/`3d`/`grafik`/`renderguard`-Testdateien; `npm run test:quick` | 259/259 grün; `test:quick` 48/49 (Index veraltet) → nach `npm run index` (`f3db2bdc`) 49/49 grün |
| Abschluss (vollständig) | `npm test` und `npm run test:fast` liefen auf der 4-Kern-VM jeweils nach 10 min ins Befehlszeitlimit (ohne Fehler bis dahin); daher vollständig aufgeteilt in `test:fast` Teil 1 (`test/[a-l]*.test.js`), `test:fast` Teil 2 (`test/[m-z]*.test.js`) – zusammen alle 242 Testdateien – und `npm run test:langsam` | **`test:fast` Teil 1 (`a–l`): 876 Tests, 0 Fehler, Exit 0**; **`test:fast` Teil 2 (`m–z`): 639 Tests, 0 Fehler, Exit 0** (gesamt `test:fast`: 1515 Tests); **`test:langsam`: 92 Tests, 0 Fehler, Exit 0** |

Schwellen- und Referenzwerte wurden nicht angepasst.

### Ergebnisgleichheit gegen `b3812b26` (`metrics`/`econ`)

Vergleich auf dem neuen Integrationsstand (`f3db2bdc`) und einem getrennten Referenz-Worktree (`../frontline-int3-ref` auf `b3812b26`, danach entfernt), nacheinander:

- **`npm run metrics`:** byteweise identisch (`diff -u` ohne Ausgabe, Exit 0; Laufzeitkopf beide `37 s`).
- **`npm run econ`:** byteweise identisch (`diff -u` ohne Ausgabe, Exit 0; Laufzeitkopf beide `88 s`).

### `stateSum`-Prüftabelle

Alle 18 Prüfsummen (`tools/ki-profil.mjs`, `natur` und `stress`, Seeds 3/7/11, Ticks 24000 / 30000 / 36000) sind über alle 48 Läufe (36 `raw` + 12 `full`, alt `b3812b26` und neu `f3db2bdc`) bitgenau identisch mit `Integration.md` (Integration 2) und `Stadt-A.md` (0 Abweichungen):

| Seed | Modus | Tick 24000 (`min20`) | Tick 30000 (`min25`) | Tick 36000 (`min30`) | Abgleich |
|---:|---|---|---|---|---|
| 3 | `natur` | `6ca642eff572` | `74e8b429e6b2` | `f25fc3d45176` | identisch (Int 2 = Stadt-A = alt = neu) |
| 7 | `natur` | `d0f9e70d72d4` | `4639b1df16fb` | `db3c64cf463e` | identisch (Int 2 = Stadt-A = alt = neu) |
| 11 | `natur` | `971016a07d72` | `58c73f956e0d` | `6ec459856620` | identisch (Int 2 = Stadt-A = alt = neu) |
| 3 | `stress` | `c7738df271bc` | `a71a9f92554f` | `ec3a32fc2972` | identisch (Int 2 = Stadt-A = alt = neu) |
| 7 | `stress` | `8a2ebfcbf7b0` | `0f11243f7c0f` | `0153a0d83de9` | identisch (Int 2 = Stadt-A = alt = neu) |
| 11 | `stress` | `7546e49dcf54` | `daa27e84dcaf` | `a207dd3df7ac` | identisch (Int 2 = Stadt-A = alt = neu) |

### Messvergleich alt (`b3812b26`) → neu (`f3db2bdc`)

Alle 36 `raw`-Läufe liefen strikt sequenziell auf derselben Maschine (alt und neu im Wechsel, je 3 Läufe, Median). Die rein deterministische Zählung `transport.build` in `aiCity` wurde separat je einmal mit `--level full` erhoben. Hinweis: Cloud-VM-Absolutwerte sind **nicht** mit Daniels PC vergleichbar, sondern nur **alt gegen neu** auf dieser Maschine.

#### `ki-profil` Modus `natur` (`buildRules=true`, `--level raw`, Minute 20–30, Median über 3 Läufe)

Befehl je Seed und Lauf: `node tools/ki-profil.mjs node --seed 3|7|11 --mode natur --level raw`. Werte für `aiCityThinkOuter` (`ai.update` mit `aiCity`) in ms; `> 16,7 ms` gibt `outerSpikesOver16` über alle KI-Denkschritte (`n = 1200`) sowie in Klammern die reinen `aiCity`-Spitzen an; `transport.build` stammt aus `--level full`.

| Seed | `n` (`aiCity`) | Mittel (ms) | p95 (ms) | p99 (ms) | Max (ms) | `> 16,7 ms` (Anteil an 1200) | `transport.build` in `aiCity` |
|---:|---:|---|---|---|---|---|---|
| 3 | 359 | 8,45 → **8,07** (−4,5 %) | 15,20 → **13,93** (−8,4 %) | 17,17 → **16,47** (−4,1 %) | 23,16 → **20,10** (−13,2 %) | 8 (0,67 %) → **7 (0,58 %)** *(nur `aiCity`: 5 → 3)* | 328 → **242** (−26,2 %) |
| 7 | 300 | 10,58 → **10,25** (−3,1 %) | 17,43 → **17,02** (−2,3 %) | 23,41 → 24,96 (+6,6 %) | 36,50 → **33,51** (−8,2 %) | 23 (1,92 %) → **18 (1,50 %)** *(nur `aiCity`: 22 → 17)* | 349 → **259** (−25,8 %) |
| 11 | 300 | 8,56 → **8,21** (−4,1 %) | 14,30 → **14,02** (−1,9 %) | 18,99 → **17,82** (−6,1 %) | 27,49 → **21,53** (−21,7 %) | 8 (0,67 %) → **5 (0,42 %)** *(nur `aiCity`: 7 → 4)* | 356 → **229** (−35,7 %) |

Rohwerte `natur` je Lauf (`Mittel / p95 / p99 / Max / >16,7 ms / >25 ms`):

| Seed | Stand | Lauf 1 | Lauf 2 | Lauf 3 |
|---:|---|---|---|---|
| 3 | alt | 8,45 / 15,20 / 16,70 / 25,93 / 7 / 1 | 8,15 / 14,06 / 17,17 / 23,16 / 8 / 0 | 8,54 / 15,20 / 17,98 / 22,39 / 15 / 0 |
| 3 | neu | 8,03 / 13,85 / 17,53 / 20,10 / 9 / 0 | 8,25 / 14,41 / 16,47 / 20,10 / 7 / 0 | 8,07 / 13,93 / 16,04 / 20,14 / 6 / 0 |
| 7 | alt | 10,58 / 17,43 / 23,41 / 37,32 / 23 / 3 | 10,27 / 17,34 / 22,85 / 36,50 / 18 / 2 | 10,60 / 18,29 / 23,60 / 34,25 / 25 / 4 |
| 7 | neu | 10,45 / 17,89 / 24,96 / 33,51 / 23 / 4 | 9,92 / 16,81 / 20,36 / 31,74 / 18 / 2 | 10,25 / 17,02 / 26,06 / 34,35 / 17 / 5 |
| 11 | alt | 8,64 / 14,14 / 19,54 / 29,12 / 9 / 2 | 8,45 / 14,30 / 18,18 / 20,41 / 5 / 1 | 8,56 / 14,50 / 18,99 / 27,49 / 8 / 2 |
| 11 | neu | 8,21 / 14,69 / 18,07 / 21,53 / 10 / 1 | 7,93 / 13,80 / 17,71 / 20,40 / 5 / 1 | 8,23 / 14,02 / 17,82 / 31,80 / 5 / 2 |

#### `ki-profil` Modus `stress` (`buildRules=false`, `--level raw`, Minute 20–30, Median über 3 Läufe)

Befehl je Seed und Lauf: `node tools/ki-profil.mjs node --seed 3|7|11 --mode stress --level raw`.

| Seed | `n` (`aiCity`) | Mittel (ms) | p95 (ms) | p99 (ms) | Max (ms) | `> 16,7 ms` (Anteil an 1200) | `transport.build` in `aiCity` |
|---:|---:|---|---|---|---|---|---|
| 3 | 375 | 7,86 → **7,60** (−3,2 %) | 13,10 → **12,37** (−5,6 %) | 17,19 → **16,14** (−6,1 %) | 40,38 → **37,02** (−8,3 %) | 7 (0,58 %) → **3 (0,25 %)** *(alle `aiCity`)* | 114 → **29** (−74,6 %) |
| 7 | 300 | 9,07 → **8,45** (−6,8 %) | 18,06 → **16,10** (−10,9 %) | 23,77 → **22,05** (−7,2 %) | 53,73 → 53,85 (+0,2 %) | 27 (2,25 %) → **13 (1,08 %)** *(alle `aiCity`)* | 190 → **43** (−77,4 %) |
| 11 | 300 | 8,03 → **7,42** (−7,5 %) | 17,07 → **15,66** (−8,3 %) | 21,21 → **19,92** (−6,1 %) | 65,18 → **52,33** (−19,7 %) | 18 (1,50 %) → **12 (1,00 %)** *(alle `aiCity`)* | 172 → **51** (−70,3 %) |

Rohwerte `stress` je Lauf (`Mittel / p95 / p99 / Max / >16,7 ms / >25 ms`):

| Seed | Stand | Lauf 1 | Lauf 2 | Lauf 3 |
|---:|---|---|---|---|
| 3 | alt | 7,63 / 12,89 / 16,48 / 44,52 / 4 / 1 | 7,86 / 13,10 / 17,19 / 36,69 / 7 / 1 | 7,91 / 13,88 / 19,49 / 40,38 / 10 / 2 |
| 3 | neu | 8,23 / 13,68 / 19,48 / 37,02 / 13 / 1 | 7,60 / 12,37 / 16,14 / 35,18 / 3 / 1 | 7,54 / 12,23 / 15,46 / 38,54 / 1 / 1 |
| 7 | alt | 9,07 / 18,43 / 23,77 / 53,73 / 28 / 3 | 8,89 / 17,42 / 25,20 / 58,46 / 21 / 4 | 9,21 / 18,06 / 22,66 / 52,33 / 27 / 3 |
| 7 | neu | 8,37 / 16,10 / 23,09 / 50,81 / 13 / 2 | 8,45 / 16,00 / 22,05 / 54,08 / 13 / 2 | 8,54 / 16,45 / 20,03 / 53,85 / 13 / 2 |
| 11 | alt | 8,03 / 17,07 / 21,21 / 65,18 / 18 / 1 | 8,03 / 17,09 / 20,82 / 93,91 / 19 / 1 | 7,85 / 16,54 / 22,53 / 53,77 / 14 / 1 |
| 11 | neu | 7,67 / 16,01 / 19,92 / 54,03 / 12 / 1 | 7,42 / 14,62 / 20,95 / 52,33 / 12 / 1 | 7,21 / 15,66 / 19,74 / 51,88 / 9 / 1 |

#### Kernaussagen Integration 3

- `transport.build`-Neuaufbauten in `aiCity` sinken wie in `Stadt-A.md` um **25,8 % bis 35,7 %** (`natur`) bzw. **70,3 % bis 77,4 %** (`stress`) bei unveränderter Gesamtaufrufzahl `transportOf`.
- Im Modus `natur` sinkt `aiCity` im Mittel um **3,1 % bis 4,5 %**, Max um **8,2 % bis 21,7 %**, und Denkschritte `> 16,7 ms` fallen von **8/23/8** auf **7/18/5** (Seed 3/7/11).
- Im Modus `stress` sinkt `aiCity` im Mittel um **3,2 % bis 7,5 %**, p95 um **5,6 % bis 10,9 %**, und Denkschritte `> 16,7 ms` fallen von **7/27/18** auf **3/13/12** (Seed 3/7/11).

### Umgebung (Integration 3)

- Linux `6.18.65`, x86_64 (Cloud-VM)
- CPU: Intel(R) Xeon(R) CPU @ 2.30GHz (4 logische CPUs)
- Arbeitsspeicher: 15 GiB
- Node `v22.23.5`, npm `12.2.2`
- Hinweis: Die Absolutwerte der 2,30-GHz-Cloud-VM sind nur **alt (`b3812b26`) gegen neu (`f3db2bdc`)** auf derselben Maschine vergleichbar.

### Nicht ausgeführte Prüfungen (Integration 3)

- Keine Browser-/GPU-Messungen (`ki-frames`, `npm run smoke`, Vorwärmen-Ladezeit/Fotos): übernimmt das Paket Vergleich auf Daniels PC.
- `npm test` und `npm run test:fast` liefen als Einzelaufrufe nach 10 min ins Befehlszeitlimit und wurden vollständig in `test:fast` Teil 1 (`a–l`, 876 Tests), `test:fast` Teil 2 (`m–z`, 639 Tests) und `test:langsam` (92 Tests) aufgeteilt.
- Kein `npm run docs` (nicht nötig, `doctables.test.js` grün), kein `npm run release`, keine Änderung an `CACHE_VERSION`, `js/version.js` oder `docs/changelog.md`, kein Push auf `main`, kein Force-Push.


