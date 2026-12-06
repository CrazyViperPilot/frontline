# Erscheinen an umkämpften Flaggen – Kurzentwurf

**Warum:** Daniel will in der Konfliktzone Fuß fassen, statt jede Welle aus der Ecke in die Mitte zu fahren. „Neue Einheiten erscheinen
an Flagge“ ist dieser Fuß, aber heute reicht ein einziger Gegner im Gebiet, und die Einheiten erscheinen wieder am Gebäude.

**Regel neu:** Einheiten erscheinen an der gewählten Flagge, **solange sie dem Team gehört** (`f.owner === team`), auch wenn sie umkämpft ist.
Erst wenn der Gegner den Balken auf 0 gedrückt hat (Flagge neutral oder fremd), erscheinen sie am Gebäude; die Wahl bleibt bestehen.

**Ziele:** Nachschub direkt in umkämpfte eigene Gebiete. **Nicht-Ziele:** KI-Wahl der Flagge (`spawnFlags`, nur von der KI genutzt,
bevorzugt ruhige Flaggen) bleibt unverändert; Stadt in der Zone, Straßen in der Zone, Viertel-Sperre sind eigene, spätere Themen.

**Ansätze:** (1) Bedingung `contested` in `flagSpot` streichen – gewählt, kleinste Änderung. (2) Erscheinen nur bis zu einem
Gegner-Übergewicht – verworfen, Daniel will: nutzbar, solange nicht erobert.

**Umsetzung:** `js/game/conquest.js` `flagSpot` ohne `f.contested`; Test in `test/conquest.test.js` („umkämpfte eigene Flagge …“) umdrehen
(erscheint im Gebiet) und Fall „neutral → am Gebäude“ prüfen; Kommentar `js/ui/hud/info.js`; PRD `docs/prd/eroberung.md`; Hilfe falls nötig;
Eintrag `docs/changes/erscheinen-umkaempft.md`. Prüfsummen von Eroberungspartien dürfen sich verschieben (bewusst nachziehen).
