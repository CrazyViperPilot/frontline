#!/usr/bin/env bash
# Lädt das Spiel per lftp auf den Webspace (aufgerufen von .github/workflows/deploy.yml, Schritt „Hochladen per FTP“).
#
# Schnell, weil (Paket „Schneller Deploy“):
#   - nur Dateien hochgehen, die sich seit dem zuletzt hochgeladenen Commit geändert haben. Der Commit steht nach jedem
#     erfolgreichen Upload in .deploy-commit im Zielordner; fehlt die Datei, ist sie unlesbar oder ist DEPLOY_FULL=true,
#     geht alles hoch (wie früher).
#   - mehrere Dateien gleichzeitig hochgehen (FTP_PARALLEL Verbindungen, Standard 4).
# Gelöschte Dateien bleiben auf dem Server liegen (wie früher ohne --delete); api/data/ (Spielstände) wird nie angefasst.
#
# Umgebung: FTP_SERVER, FTP_USER, LFTP_PASSWORD (Pflicht); FTP_DIR (Standard ./, mit Schrägstrich am Ende),
# FTP_PROTOCOL (ftps|ftp), FTP_SECURITY (strict|loose), FTP_PARALLEL (Standard 4), DEPLOY_FULL (true = alles hochladen).
# Aufruf im Wurzelordner des Repos (Checkout des hochzuladenden Stands).
set -euo pipefail

# Was der Browser braucht, plus Spielstand-Backend api/ und Admin-Panel admin/ (nicht im Offline-Cache).
PATHS=(.htaccess index.html editor.html manifest.json sw.js css js icons textures api admin)
FTP_DIR="${FTP_DIR:-./}"
case "$FTP_DIR" in */) ;; *) FTP_DIR="$FTP_DIR/" ;; esac
PARALLEL="${FTP_PARALLEL:-4}"
MARK="${FTP_DIR}.deploy-commit"
ssl=$([ "${FTP_PROTOCOL:-ftps}" = "ftp" ] && echo false || echo true)
verify=$([ "${FTP_SECURITY:-strict}" = "loose" ] && echo no || echo yes)
head=$(git rev-parse HEAD)

# lftp mit den gemeinsamen Einstellungen; Befehle von stdin. Exit-Code: der des letzten Befehls vor bye. Kein cmd:fail-exit:
# damit hängt lftp nach einem Fehler, statt sich zu beenden; abhängige Befehle stattdessen mit && verketten.
ftp() {
  {
    echo "set ftp:ssl-force $ssl"
    echo "set ftp:ssl-protect-data $ssl"
    echo "set ssl:verify-certificate $verify"
    echo "set ftp:passive-mode true"
    echo "set net:timeout 20"
    echo "set net:max-retries 2"
    cat
    echo "bye"
  } | lftp --env-password -u "$FTP_USER" "$FTP_SERVER"
}

# Zuletzt hochgeladener Commit (40 Hex-Zeichen), sonst leer.
old=""
if [ "${DEPLOY_FULL:-false}" != "true" ]; then
  old=$(echo "cat $MARK" | ftp 2>/dev/null | tr -cd '0-9a-f' | head -c 40 || true)
  [ ${#old} -eq 40 ] || old=""
fi

rm -rf site && mkdir site
mode="alles"
if [ -n "$old" ] && { git cat-file -e "$old^{commit}" 2>/dev/null || git fetch -q --no-tags --depth=1 origin "$old" 2>/dev/null; }; then
  mode="Änderungen seit ${old:0:7}"
  # Geänderte und neue Dateien (ohne gelöschte), Namen mit -z sicher auch bei Leerzeichen.
  git diff -z --name-only --no-renames --diff-filter=d "$old" HEAD -- "${PATHS[@]}" |
    while IFS= read -r -d '' f; do
      mkdir -p "site/$(dirname "$f")"
      cp -p "$f" "site/$f"
    done
else
  [ -z "$old" ] || echo "::notice::Commit $old vom letzten Upload nicht gefunden: lade alles hoch."
  for p in "${PATHS[@]}"; do [ ! -e "$p" ] || cp -r "$p" site/; done
fi
# Doku für Entwickler (CLAUDE.md je Ordner) nicht hochladen.
find site -name CLAUDE.md -delete
count=$(find site -type f | wc -l)
echo "Hochladen ($mode): $count Datei(en), $PARALLEL gleichzeitig"
find site -type f | sed 's|^site/|  |' | sort | sed -n '1,50p' # nicht head: bräche sort mit SIGPIPE ab (pipefail)
[ "$count" -le 50 ] || echo "  … und $((count - 50)) weitere"

mark=$(mktemp)
echo "$head" > "$mark"
# Den Stand erst nach erfolgreichem Upload merken: && führt put nur aus, wenn mirror gelang.
upload="mirror --reverse --no-perms --parallel=$PARALLEL site/ $FTP_DIR && "
[ "$count" -gt 0 ] || upload=""
echo "mkdir -p -f $FTP_DIR && ${upload}put $mark -o $MARK" | ftp
rm -f "$mark"
echo "Hochgeladen: Stand ${head:0:7} ($mode)"
