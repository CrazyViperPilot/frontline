# Betrieb: Tests in der CI und Veröffentlichung

Lesen, wenn es um Deploy, Secrets oder den Webspace geht.

## CI

- `.github/workflows/test.yml` („Test“, Deploy-Tor) läuft bei jedem Push und Pull Request: alle Tests ohne „[langsam]“ und ohne
  „[KI-Partie]“ auf drei parallele Jobs verteilt (`npm run test:tor -- --test-shard=N/3`); grün erst, wenn alle drei grün sind.
- `.github/workflows/ki-partien.yml` („KI-Partien“) läuft parallel: „[langsam]“- und „[KI-Partie]“-Tests (`npm run test:langsam`, zwei
  Jobs) und die KI-Kennzahlen (`npm run metrics`). Rot ist nur ein Hinweis: Der Deploy wartet nicht darauf. Die roten Tests stehen in
  der Zusammenfassung des Laufs (Actions → Lauf → Summary).
- Der Zeitwächter von `tools/runtests.mjs` (Test ohne „[langsam]“ über 8 s) warnt in der CI nur (`docs/testen.md`).

## Veröffentlichung

- `.github/workflows/deploy.yml` lädt das Spiel nach jedem Push auf `main` (nach grünem Workflow „Test“) per FTP auf Daniels Webspace: <https://phpexpert.de/frontline/>.
- Hochgeladen werden nur die Dateien, die sich seit dem letzten Upload geändert haben, vier gleichzeitig (`tools/deploy-upload.sh`).
  Den zuletzt hochgeladenen Commit merkt sich der Deploy in `.deploy-commit` im Zielordner; fehlt die Datei oder ist der Commit
  unbekannt, geht alles hoch. Von Hand alles hochladen: Actions → Deploy → Run workflow, Haken „Alle Dateien hochladen“.
- Secrets für den Upload: `FTP_SERVER`, `FTP_USER`, `FTP_PASSWORD`.
- Secrets für die Datenbank: `DB_SERVER`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (Pflicht für `api/save.php` und `api/auth.php`).
- Secrets für das Postfach der Konto-Mails: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`.
  Fehlen sie, gibt es nur eine Warnung; die API meldet dann beim Mailversand einen Fehler. Doku: `docs/prd/konto.md`.
- Secrets für das Admin-Panel: `ADMIN_USER`, `ADMIN_PASSWORD`.
  Nur Name und `password_hash` landen in `api/config.php`; fehlen sie, antwortet `api/admin.php` mit 503.
  Doku: `docs/prd/konto.md`, Abschnitt „Admin-Panel“.
- Optionale Variablen: `FTP_DIR` (Zielordner, Standard `./`), `FTP_PROTOCOL` (`ftps` oder `ftp`), `FTP_SECURITY` (`strict` oder `loose`),
  `FTP_PARALLEL` (gleichzeitige Uploads, Standard 4; kleiner, wenn der Webspace Verbindungen begrenzt).
- Hochgeladen werden nur die Dateien, die der Browser braucht, plus:
  - `api/`: Spielstand-Backend `api/save.php`, Konten `api/auth.php`, Admin-API `api/admin.php`, gemeinsamer Code `api/lib/` (PHP).
  - `admin/`: Admin-Panel, nicht im Offline-Cache.
  - Dateien, Spiegelwerte und Tests des Server-Teils: `api/CLAUDE.md`.
- `api/data/` auf dem Server wird nie überschrieben oder gelöscht.
