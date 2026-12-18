
### frueh7
| Stand | Läufe | Minuten | Arbeit > 16,7 ms je min | Arbeit > 25 ms je min | Arbeit Max je Bild (Median / Max der Läufe) | Arbeit p99 | update Ø ms | update p99 | update Max (Median / Max) | update > 5 ms je min | update > 16,7 ms je min | größter paint ms | größte Zahl neuer Path2D je paint |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| vorher | 1 | 5,0 | 4,99 | 3,99 | 43,3 / 43,3 | 8,2 | 0,104 | 0,20 | 25,4 / 25,4 | 3,59 | 3,59 | 25,2 | 780 |
| nachher | 2 | 10,0 | 3,20 | 1,80 | 29,6 / 1223,2 | 8,9 | 0,092 | 0,20 | 5,4 / 8,6 | 0,50 | 0,00 | 4,6 | 143 |

### s11
| Stand | Läufe | Minuten | Arbeit > 16,7 ms je min | Arbeit > 25 ms je min | Arbeit Max je Bild (Median / Max der Läufe) | Arbeit p99 | update Ø ms | update p99 | update Max (Median / Max) | update > 5 ms je min | update > 16,7 ms je min | größter paint ms | größte Zahl neuer Path2D je paint |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| vorher | 3 | 6,0 | 13,15 | 4,33 | 43,4 / 45,8 | 13,3 | 0,139 | 0,33 | 32,4 / 33,5 | 3,49 | 3,49 | 33,0 | 854 |
| nachher | 3 | 6,0 | 7,82 | 0,50 | 27,9 / 28,4 | 12,5 | 0,111 | 0,30 | 6,4 / 7,0 | 0,50 | 0,00 | 4,2 | 87 |

### s3
| Stand | Läufe | Minuten | Arbeit > 16,7 ms je min | Arbeit > 25 ms je min | Arbeit Max je Bild (Median / Max der Läufe) | Arbeit p99 | update Ø ms | update p99 | update Max (Median / Max) | update > 5 ms je min | update > 16,7 ms je min | größter paint ms | größte Zahl neuer Path2D je paint |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| vorher | 3 | 6,0 | 6,82 | 2,33 | 44,7 / 54,7 | 12,5 | 0,123 | 0,30 | 33,6 / 34,6 | 1,50 | 1,50 | 34,0 | 806 |
| nachher | 3 | 6,0 | 5,49 | 0,83 | 28,8 / 29,6 | 11,9 | 0,106 | 0,30 | 5,9 / 6,7 | 0,33 | 0,00 | 4,9 | 78 |

### s7
| Stand | Läufe | Minuten | Arbeit > 16,7 ms je min | Arbeit > 25 ms je min | Arbeit Max je Bild (Median / Max der Läufe) | Arbeit p99 | update Ø ms | update p99 | update Max (Median / Max) | update > 5 ms je min | update > 16,7 ms je min | größter paint ms | größte Zahl neuer Path2D je paint |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| vorher | 3 | 6,0 | 6,32 | 1,66 | 41,0 / 48,7 | 12,5 | 0,118 | 0,30 | 30,9 / 31,1 | 1,00 | 1,00 | 30,7 | 806 |
| nachher | 3 | 6,0 | 6,16 | 0,67 | 31,0 / 36,2 | 12,4 | 0,110 | 0,30 | 7,3 / 7,4 | 0,50 | 0,00 | 4,9 | 78 |

### Bilder mit CPU-Arbeit > 16,7 ms: Mitläufer
| Stand | Bilder | mit Neuaufbau der statischen Stadt-Schicht | mit Stadt-KI | mit Mehrfach-Tick | mit GC | Rendering (CPU) als Hauptursache |
|---|---:|---:|---:|---:|---:|---:|
| vorher | 183 | 109 | 79 | 1 | 0 | 178 |
| nachher | 149 | 129 | 68 | 3 | 0 | 145 |
