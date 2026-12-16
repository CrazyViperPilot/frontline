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
