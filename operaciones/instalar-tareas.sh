#!/usr/bin/env bash
# Install only named LeeContigo user units. Existing keys remain under the operator's control.
set -Eeuo pipefail
umask 077
source_dir=$(cd -- "$(dirname -- "$0")" && pwd -P)
ops="$HOME/.local/share/leecontigo/operacion"
units="$HOME/.config/systemd/user"
for cmd in node openssl docker flock systemctl; do command -v "$cmd" >/dev/null; done
node --disable-warning=ExperimentalWarning -e 'if(typeof require("node:sqlite").backup!=="function")process.exit(1)'
systemctl --user is-active --quiet default.target
test "$(loginctl show-user "$(id -un)" -p Linger --value)" = yes
mkdir -p "$ops/bin" "$ops/copias" "$ops/estado" "$ops/claves" "$units"
if [[ ! -f "$ops/claves/recuperacion.pem" || ! -f "$ops/claves/recuperacion.key" ]]; then
  echo 'Configura en operacion/claves el certificado y la clave de recuperación para ejecutar los simulacros.' >&2
  exit 1
fi
test "$(stat -c %a "$ops/claves/recuperacion.key")" = 600
for file in respaldo.mjs salud.mjs tareas-beta.sh; do
  install -m 700 "$source_dir/$file" "$ops/bin/$file.nuevo"
  mv -f -- "$ops/bin/$file.nuevo" "$ops/bin/$file"
done
for task in respaldo salud simulacro; do
  base="leecontigo-beta-$task"
  cat > "$units/$base.service.nuevo" <<UNIT
[Unit]
Description=LeeContigo beta · $task
[Service]
Type=oneshot
UMask=0077
NoNewPrivileges=yes
TimeoutStartSec=15min
ExecStart=/bin/bash "%h/.local/share/leecontigo/operacion/bin/tareas-beta.sh" $task
UNIT
  case "$task" in
    respaldo) schedule=$'OnCalendar=*-*-* 00,12:15:00 UTC\nPersistent=true';;
    simulacro) schedule=$'OnCalendar=Mon *-*-01..07 04:00:00 UTC\nPersistent=true';;
    salud) schedule=$'OnStartupSec=3min\nOnUnitActiveSec=5min';;
  esac
  cat > "$units/$base.timer.nuevo" <<UNIT
[Unit]
Description=Programar LeeContigo beta · $task
[Timer]
$schedule
AccuracySec=1min
[Install]
WantedBy=timers.target
UNIT
  mv -f -- "$units/$base.service.nuevo" "$units/$base.service"
  mv -f -- "$units/$base.timer.nuevo" "$units/$base.timer"
done
systemctl --user daemon-reload
systemctl --user start leecontigo-beta-respaldo.service
systemctl --user start leecontigo-beta-simulacro.service
systemctl --user start leecontigo-beta-salud.service
systemctl --user enable --now leecontigo-beta-{respaldo,salud,simulacro}.timer
