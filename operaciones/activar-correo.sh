#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

if [[ $# != 2 || ! $1 =~ ^(comprobar|activar|desactivar)$ ]]; then
  echo 'Uso: bash activar-correo.sh comprobar|activar|desactivar ARCHIVO_PRIVADO' >&2
  exit 2
fi

mode=$1
candidate=$(realpath -e -- "$2")
root="$HOME/.local/share/leecontigo"
current="$root/service.env"
service=leecontigo-cuentas-beta
previous=leecontigo-cuentas-correo-anterior
[[ -f "$candidate" && "$candidate" != "$(realpath -e -- "$current")" ]]
[[ "$(stat -c '%u:%a' "$candidate")" == "$(id -u):600" ]]
[[ "$(id -u):$(id -g)" == '1000:1000' ]]
exec 9>"$root/.deploy.lock"
flock -w 180 9

staged=$(mktemp "$root/.service-correo-XXXXXXXX")
stopped=0 renamed=0 committed=0
finish() {
  local status=$?
  trap - EXIT
  if (( stopped && ! committed )); then
    set +e
    if (( renamed )); then
      docker rm -f "$service" >/dev/null 2>&1
      docker rename "$previous" "$service"
    fi
    docker start "$service" >/dev/null || echo 'Revisa el contenedor anterior de cuentas.' >&2
  fi
  rm -f -- "$staged"
  exit "$status"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
install -m 600 "$candidate" "$staged"

python3 - "$current" "$staged" "$mode" <<'PY'
import re, sys
def load(path):
    values = {}
    with open(path, encoding="utf-8") as source:
        for line in source.read().splitlines():
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            key, separator, value = line.partition("=")
            if not separator or not re.fullmatch("[A-Z][A-Z0-9_]*", key) or key in values:
                sys.exit("Usa un archivo privado en formato Docker KEY=VALUE, sin duplicados.")
            values[key] = value
    return values
before, after = map(load, sys.argv[1:3])
allowed = {"LEECONTIGO_" + key for key in (
    "APP_ORIGIN", "SENDMAIL_PATH", "MAIL_FROM", "SELF_SERVICE_MAIL",
    "SMTP_ENABLED", "SMTP_HOST", "SMTP_PORT", "SMTP_TLS", "SMTP_USER", "SMTP_PASSWORD",
)}
if {k: v for k, v in before.items() if k not in allowed} != {k: v for k, v in after.items() if k not in allowed}:
    sys.exit("La configuración ajena al correo debe conservarse.")
flags = (after.get("LEECONTIGO_SMTP_ENABLED"), after.get("LEECONTIGO_SELF_SERVICE_MAIL"))
if after.get("LEECONTIGO_SENDMAIL_PATH"):
    sys.exit("Deja LEECONTIGO_SENDMAIL_PATH vacío al operar SMTP.")
if sys.argv[3] == "activar" and flags != ("1", "1"):
    sys.exit("Activa las dos opciones de correo en la configuración candidata.")
if sys.argv[3] == "desactivar" and any(value not in (None, "", "0") for value in flags):
    sys.exit("Deja las dos opciones de correo en cero para desactivarlas.")
PY

app=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app"}}{{.Source}}{{end}}{{end}}' "$service")
data=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}' "$service")
image=$(docker inspect -f '{{.Image}}' "$service")
[[ "$app" == "$root"/releases/*/servidor-cuentas ]]
[[ "$data" == "$root/data" || "$data" == "$root"/data-* ]]
[[ -f "$app/comprobar-correo.mjs" && -f "$data/cuentas.sqlite" ]]
module="${app%/*}/node_modules/nodemailer"
[[ -f "$module/package.json" && "$image" =~ ^sha256:[0-9a-f]{64}$ ]]
opts=(--network host --cap-drop ALL --security-opt no-new-privileges --read-only --user 1000:1000
  --cpus 1 --memory 256m --pids-limit 64 --tmpfs /tmp:rw,nosuid,nodev,noexec,size=64m,mode=1777
  -v "$app:/app:ro" -v "$module:/node_modules/nodemailer:ro")

if [[ "$mode" != desactivar ]]; then
  docker run --rm "${opts[@]}" --env-file "$staged" "$image" node /app/comprobar-correo.mjs
fi
if [[ "$mode" == comprobar ]]; then exit 0; fi
if docker inspect "$previous" >/dev/null 2>&1; then
  echo 'Revisa el contenedor anterior antes de cambiar el correo.' >&2
  exit 3
fi
status_dir="$root/operacion/estado"
mkdir -p -- "$status_dir"
docker stop "$service" >/dev/null
stopped=1
docker rename "$service" "$previous"
renamed=1
docker run -d --name "$service" --restart unless-stopped "${opts[@]}" --env-file "$staged" \
  -e LEECONTIGO_OPERATIONS_STATUS_FILE=/status/salud.json -v "$status_dir:/status:ro" \
  -v "$data:/data:rw" "$image" node /app/server.mjs >/dev/null
for unused in {1..15}; do
  if curl --max-time 2 -fsS -o /dev/null http://127.0.0.1:4782/healthz 2>/dev/null; then
    mv -f -- "$staged" "$current"
    committed=1
    docker rm "$previous" >/dev/null
    printf 'Correo de LeeContigo actualizado (%s).\n' "$mode"
    exit 0
  fi
  sleep 1
done
echo 'La cuenta no recuperó la salud; se restablece el contenedor anterior.' >&2
exit 1
