#!/usr/bin/env bash
# Run as the existing beta operator on Linux. All outputs contain operational metadata only.
set -Eeuo pipefail
umask 077
root="$HOME/.local/share/leecontigo"
ops="$root/operacion"
bin="$ops/bin"
snapshots="$ops/copias"
cert="$ops/claves/recuperacion.pem"
key="$ops/claves/recuperacion.key"
mkdir -p "$snapshots" "$ops/estado"
case "${1:-}" in
  respaldo|simulacro)
    # Do not race a release that switches the persisted Docker mount.
    exec 9>"$root/.deploy.lock"
    flock -s -w 180 9
    image=$(docker inspect -f '{{.Config.Image}}' leecontigo-cuentas-beta)
    source_dir=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}' leecontigo-cuentas-beta)
    app_dir=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app"}}{{.Source}}{{end}}{{end}}' leecontigo-cuentas-beta)
    root_real=$(realpath -e "$root")
    source_dir=$(realpath -e "$source_dir")
    app_dir=$(realpath -e "$app_dir")
    case "$source_dir" in "$root_real"/data|"$root_real"/data-*) ;; *) exit 2;; esac
    case "$app_dir" in "$root_real"/releases/*/servidor-cuentas) ;; *) exit 2;; esac
    [[ "$image" =~ ^node@sha256:[0-9a-f]{64}$ ]]
    test -f "$source_dir/cuentas.sqlite"
    ;;
esac
case "${1:-}" in
  respaldo)
    result=$(node --disable-warning=ExperimentalWarning "$bin/respaldo.mjs" crear "$source_dir/cuentas.sqlite" "$snapshots" "$cert")
    printf '%s\n' "$result"
    ;;
  simulacro)
    started=$(date +%s)
    snapshot=$(find "$snapshots" -maxdepth 1 -type f -name 'leecontigo-*.cms' -printf '%f\n' | LC_ALL=C sort | tail -1)
    [[ "$snapshot" =~ ^leecontigo-[0-9]{8}T[0-9]{9}Z-[a-f0-9]{12}\.cms$ ]]
    lab=$(mktemp -d "$ops/.simulacro-XXXXXXXX")
    trap 'rm -r -- "$lab"' EXIT
    node --disable-warning=ExperimentalWarning "$bin/respaldo.mjs" restaurar "$snapshots/$snapshot" "$lab/datos" "$cert" "$key"
    # The rehearsal container receives only the restored directory, no credentials or network.
    docker run --rm --network none --cap-drop ALL --security-opt no-new-privileges --read-only \
      --pids-limit 64 --cpus 1 --memory 256m --user "$(id -u):$(id -g)" \
      --tmpfs /tmp:rw,nosuid,nodev,noexec,size=64m,mode=1777 \
      -e LEECONTIGO_IDENTITY_DB=/simulacro/cuentas.sqlite \
      -v "$app_dir:/app:ro" -v "$lab/datos:/simulacro:rw" "$image" node /app/admin.mjs revoke-restored --confirm
    node --disable-warning=ExperimentalWarning --input-type=module - "$lab/datos/cuentas.sqlite" <<'JS'
import { DatabaseSync } from "node:sqlite";
const db=new DatabaseSync(process.argv[2],{readOnly:true});
try {
  for(const name of ["sessions","codes","enrollment_codes","workspace_invitations"]){
    if(db.prepare("SELECT 1 FROM "+name+" LIMIT 1").get()) process.exitCode=1;
  }
  if(db.prepare("PRAGMA user_version").get().user_version>=5 &&
     db.prepare("SELECT 1 FROM platform_operators LIMIT 1").get()) process.exitCode=1;
  if(db.prepare("PRAGMA user_version").get().user_version>=6 &&
     db.prepare("SELECT 1 FROM adult_registrations WHERE proof_hash IS NOT NULL OR proof_until IS NOT NULL OR recovery_hash IS NOT NULL LIMIT 1").get()) process.exitCode=1;
  if(db.prepare("PRAGMA user_version").get().user_version>=10 &&
     (db.prepare("SELECT 1 FROM parent_consent_codes LIMIT 1").get() || db.prepare("SELECT 1 FROM parent_consents c JOIN learning_profiles p ON p.id=c.profile_id WHERE c.revoked_at IS NULL OR p.archived=0 LIMIT 1").get())) process.exitCode=1;
  if(db.prepare("PRAGMA user_version").get().user_version>=11 &&
     (db.prepare("SELECT 1 FROM school_consent_codes LIMIT 1").get() || db.prepare("SELECT 1 FROM school_consent_approvals WHERE suspended_at IS NULL LIMIT 1").get() || db.prepare("SELECT 1 FROM school_consents c JOIN learning_profiles p ON p.id=c.profile_id WHERE c.revoked_at IS NULL OR p.archived=0 LIMIT 1").get())) process.exitCode=1;
  if(db.prepare("SELECT 1 FROM learning_profiles WHERE entry_hash IS NOT NULL OR session_hash IS NOT NULL OR entry_until IS NOT NULL OR session_until IS NOT NULL LIMIT 1").get() ||
     db.prepare("PRAGMA integrity_check").get().integrity_check!=="ok" || db.prepare("PRAGMA foreign_key_check").get()) process.exitCode=1;
}finally {db.close();}
JS
    printf '{"simulacro":"ok","archivo":"%s","segundos":%d}\n' "$snapshot" "$(( $(date +%s) - started ))"
    ;;
  salud)
    output=$(mktemp "$ops/estado/.salud-XXXXXXXX")
    trap 'rm -f -- "$output"' EXIT
    rc=0
    node --disable-warning=ExperimentalWarning "$bin/salud.mjs" "$snapshots" > "$output" || rc=$?
    cat "$output"
    mv -f -- "$output" "$ops/estado/salud.json"
    exit "$rc"
    ;;
  *) echo 'Uso: tareas-beta.sh respaldo|simulacro|salud' >&2; exit 2;;
esac
