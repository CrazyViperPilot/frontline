# Arbeitspaket „Geräte“ – echte Browser-Messung auf Hardware-WebGL

> Zwischenstand: Phase 1 (Vorbereitung, Hardware-Nachweis, Test) erledigt. Messläufe und Auswertung folgen in Phase 2.

## 1. Umgebung

| Merkmal | Wert |
|---|---|
| Betriebssystem | Windows 11 (Build 10.0.26300) |
| CPU | AMD Ryzen 7 7700X (8 Kerne, 16 Threads) |
| GPU | NVIDIA GeForce RTX 4070 Ti SUPER (Treiber 32.0.16.1088) |
| RAM | 32 GB |
| Node.js | v22.23.2 |
| Browser | Playwright 1.66.0, Chromium 160.0.8195.19 |
| WebGL-Renderer | `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER (0x00002705) Direct3D11 vs_5_0 ps_5_0, D3D11)` |
| Klassifikation | **Hardware-WebGL** |

Aufruf (Playwright außerhalb des Repos):

```sh
NODE_PATH=C:/Users/daniel/pw/node_modules node tools/ki-frames.mjs --seed 7 --stress 5 --mode 3d --duration 10
```

Ergebnis Kurzlauf: 59,9 fps, Frame Ø 16,7 ms / p95 20,9 / max 34,7 ms, Render Ø 3,9 ms, 0 Browserfehler.

## 2. Messläufe und Vergleich

Folgen in Phase 2.
