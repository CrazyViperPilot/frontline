# api/ und admin/ – Server-Teil (PHP, MySQL per PDO) und Admin-Panel

Regeln: `docs/prd/konto.md`. Deploy, Secrets: `docs/betrieb.md`. Jede Datei hat einen Kopfkommentar mit allen Aktionen.
Antwort immer JSON, Aktion im JSON-Feld `action`; Fehler `{"error": "…"}` mit HTTP-Code. Tabellen legen sich selbst an.

- `save.php` – Spielstände am Konto (SP1, KO2): Liste, Laden, Speichern, Umbenennen, Löschen; nur mit Sitzung (sonst 401).
  `FL_MAX_BYTES`, `FL_MAX_SAVES`, `check_id`, `fl_saves_upgrade`
- `auth.php` – Konten (KO1, KO4): Registrieren mit Mail, Bestätigen, Login, Passwort vergessen, Kasse zurücksetzen, Nickname,
  Premium-Historie, Deaktivieren. `fl_register`, `fl_login`, `fl_me`, `fl_reset`; Grenzen `FL_LOGIN_*`, `FL_MAIL_*`
- `match.php` – Signierter Match-Start (MS1, MS2): Aktion `tokens` (Vorrat bis 3), `finish` (Kasse auf Endstand, Zeile in `matches`).
  `match_tokens_action`, `match_finish_action`, `match_stats_action`
- `admin.php` – Admin-API (ADM1): Login (Cookie `fl_admin`), `users`, `stats`, `approve`, `block`, `activate`, `plan`, `setwallet`, `delete`.
  `admin_login`, `admin_users`, `admin_stats`; ohne Admin-Zugang in `config.php` 503
- `lib/http.php` – CORS, Herkunft, JSON-Antworten, Protokoll. `fl_cors`, `fl_check_origin`, `fail`, `out`, `fl_log`
- `lib/db.php` – Zugang aus `config.php`, PDO. `fl_config`, `fl_db`, `fl_db_error`
- `lib/konto.php` – Tabellen der Konten, Sitzung aus Cookie `fl_session`, Sperre, Kasse. `current_user`, `fl_session_user`, `FL_WALLET_*`
- `lib/match.php` – Geheimnis (Tabelle `meta`), Signatur der Tokens (HMAC-SHA256). `fl_sign`, `fl_verify`, `match_game_info`
- `lib/mail.php` – eigener SMTP-Client ohne Bibliothek (465 TLS, sonst STARTTLS). `fl_mail_send`, Fehler `FlMailError`
- `.htaccess`, `lib/.htaccess`, `data/.htaccess` – sperren `config.php`, `lib/` und `data/` gegen Abruf von außen
- `admin/index.html`, `admin/admin.js`, `admin/admin.css` – Admin-Panel (/frontline/admin/): kein Modul, kein Framework,
  spricht `../api/admin.php`; Texte vom Server nur über `textContent`

## Besonderheiten

- PHP-Spiegel von `js/data/balance.js`, bei Änderung mitziehen: `FL_WALLET_START` = `startRes.money` (800),
  `FL_WALLET_MAX` = `walletMax` (5000), `FL_MATCH_TOKEN_DAYS` = `match.tokenDays` (7). `FL_MATCH_MAX_GAIN` hat keinen Spiegel.
- `config.php` (DB, SMTP, Admin-Name und `password_hash`) schreibt der Deploy aus den Secrets; in `.gitignore`, nie committen.
- `data/` auf dem Server nie überschreiben oder löschen (Deploy ohne `--delete`); seit SP1 liegen Stände in MySQL.
- `api/` und `admin/` stehen nicht in `sw.js` (`ASSETS`): nicht im Offline-Cache.
- Kein PHP in den Node-Tests außer `test/matchphp.test.js` (übersprungen ohne `php`); Abläufe gegen MariaDB von Hand
  (`docs/prd/konto.md`, „Tests“). Client und Verdrahtung: `test/admin.test.js`, `test/konto.test.js`, `test/kasse.test.js`,
  `test/match.test.js`, `test/saves.test.js`, `test/spielstatistik.test.js`.
