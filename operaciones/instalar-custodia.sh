#!/usr/bin/env bash
# Prepare an optional user timer without starting transfers.
set -Eeuo pipefail
umask 077
if [[ $# -ne 1 ]]; then
  echo 'Uso: bash operaciones/instalar-custodia.sh DIRECTORIO_MONTADO' >&2
  exit 1
fi
source_dir=$(cd -- "$(dirname -- "$0")" && pwd -P)
ops="$HOME/.local/share/leecontigo/operacion"
units="$HOME/.config/systemd/user"
custody="$ops/custodia"
base=leecontigo-beta-custodia
for cmd in node openssl systemctl loginctl; do command -v "$cmd" >/dev/null; done
systemctl --user is-active --quiet default.target
test "$(loginctl show-user "$(id -un)" -p Linger --value)" = yes
for unit in "$base.timer" "$base.service"; do
  case "$(systemctl --user show --property=ActiveState --value "$unit")" in
    inactive|failed) ;;
    *) echo 'Detén el temporizador y el servicio de custodia antes de reconfigurar.' >&2; exit 1 ;;
  esac
done
if [[ ! -d "$ops/copias" ]]; then
  echo 'Instala primero el respaldo local de LeeContigo.' >&2
  exit 1
fi

configuration=$(node --disable-warning=ExperimentalWarning "$source_dir/custodia.mjs" preparar "$ops/copias" "$1")
# Fail before installing a unit if the mount check reports no configuration.
test -n "$configuration"
mkdir -p "$custody" "$units"
for file in respaldo.mjs custodia.mjs; do
  install -m 700 "$source_dir/$file" "$custody/$file.nuevo"
  mv -f -- "$custody/$file.nuevo" "$custody/$file"
done
printf '%s\n' "$configuration" > "$custody/destino.json.nuevo"
mv -f -- "$custody/destino.json.nuevo" "$custody/destino.json"

cat > "$units/$base.service.nuevo" <<'UNIT'
[Unit]
Description=LeeContigo beta · custodia externa cifrada
After=leecontigo-beta-respaldo.service
[Service]
Type=oneshot
UMask=0077
NoNewPrivileges=yes
TimeoutStartSec=15min
ExecStart=/usr/bin/env node --disable-warning=ExperimentalWarning "%h/.local/share/leecontigo/operacion/custodia/custodia.mjs" ejecutar "%h/.local/share/leecontigo/operacion/copias" "%h/.local/share/leecontigo/operacion/custodia/destino.json"
UNIT

cat > "$units/$base.timer.nuevo" <<'UNIT'
[Unit]
Description=Programar la custodia externa de LeeContigo
[Timer]
OnCalendar=*-*-* 00,12:45:00 UTC
Persistent=true
AccuracySec=1min
[Install]
WantedBy=timers.target
UNIT

mv -f -- "$units/$base.service.nuevo" "$units/$base.service"
mv -f -- "$units/$base.timer.nuevo" "$units/$base.timer"
systemctl --user daemon-reload
echo 'Custodia instalada. El temporizador no se activa durante la instalación.'
