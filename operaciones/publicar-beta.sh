#!/usr/bin/env bash
# Existing dedicated beta only. Keep its network, credentials and pinned image.
set -Eeuo pipefail
umask 077
if [[ $# != 4 || ! $1 =~ ^[0-9a-f]{40}$ || ! $3 =~ ^[0-9a-f]{64}$ || ! $4 =~ ^(solo-web|completo)$ ]]; then
  echo 'Uso: publicar-beta.sh COMMIT ARCHIVO_TAR_GZ SHA256 solo-web|completo' >&2; exit 2
fi
sha=$1; archive=$(realpath -e "$2"); expected=$3; mode=$4
root="$HOME/.local/share/leecontigo"; ops="$root/operacion"
release="$root/releases/${sha:0:12}"; newdata="$root/data-${sha:0:12}"
web=leecontigo-web-beta; service=leecontigo-cuentas-beta; bridge=leecontigo-vercel-bridge
priorweb="leecontigo-web-anterior-${sha:0:12}"; priorsvc="leecontigo-cuentas-anterior-${sha:0:12}"
image="node@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f"
identity_tmp=(--tmpfs /tmp:rw,nosuid,nodev,noexec,size=64m,mode=1777)
exec 9>"$root/.deploy.lock"; flock -w 180 9
[[ "$(sha256sum "$archive" | cut -d' ' -f1)" == "$expected" ]]
image_id=$(docker image inspect -f '{{.Id}}' "$image")
[[ "$image_id" =~ ^sha256:[0-9a-f]{64}$ ]]
[[ "$(docker inspect -f '{{.Image}}' "$web")" == "$image_id" && "$(docker inspect -f '{{.Image}}' "$service")" == "$image_id" ]]
[[ "$(id -u):$(id -g)" == '1000:1000' ]]
[[ ! -e "$release" && ! -e "$newdata" ]]
for name in "$priorweb" "$priorsvc"; do if docker inspect "$name" >/dev/null 2>&1; then exit 3; fi; done
olddata=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}' "$service")
olddata=$(realpath -e "$olddata")
case "$olddata" in "$root"/data|"$root"/data-*) ;; *) exit 2;; esac
bridge_before=$(docker inspect -f '{{.Id}} {{.State.StartedAt}}' "$bridge")
mkdir -m 700 "$release"
python3 - "$archive" "$release" <<'PY'
import tarfile,sys,pathlib
with tarfile.open(sys.argv[1],"r:gz") as src:
    items=src.getmembers()
    if any((not (e.isfile() or e.isdir()) or ".." in pathlib.PurePosixPath(e.name).parts or e.name.startswith("/")) for e in items):
        sys.exit("Archivo de release inesperado")
    src.extractall(sys.argv[2],members=items,filter="data")
PY
for file in package-lock.json next.config.ts servidor-cuentas/server.mjs operaciones/comparar-bases.py; do test -f "$release/$file"; done
[[ ! -e "$release/node_modules" && ! -e "$release/.env" ]]
docker run --rm --name "leecontigo-build-${sha:0:12}" --user 1000:1000 --read-only --security-opt no-new-privileges --cap-drop ALL --pids-limit 450 --cpus 2 --memory 3500m --tmpfs /tmp:rw,nosuid,nodev,size=780m \
  -e HOME=/tmp -e NEXT_TELEMETRY_DISABLED=1 -e NEXT_TURBOPACK_USE_SYSTEM_TLS_CERTS=1 -v "$release:/app:rw" -w /app "$image" sh -ec 'npm ci --include=dev --no-audit --no-fund && npm run build'
printf '%s\n' "$sha" > "$release/RELEASE_COMMIT"
test -s "$release/.next/BUILD_ID"; test -f "$release/node_modules/nodemailer/package.json"; mkdir -p "$release/.next/cache"
lab=$(mktemp -d "$ops/.release-XXXXXXXX")
backup="$release/operaciones/respaldo.mjs"; compare="$release/operaciones/comparar-bases.py"
cert="$ops/claves/recuperacion.pem"; key="$ops/claves/recuperacion.key"
snapshot(){
  node --disable-warning=ExperimentalWarning "$backup" crear "$1/cuentas.sqlite" "$ops/copias" "$cert" |
    node -e 'let s="";process.stdin.on("data",c=>s+=c);process.stdin.on("end",()=>process.stdout.write(JSON.parse(s).name))'
}
restore(){
  node --disable-warning=ExperimentalWarning "$backup" restaurar "$ops/copias/$1" "$2" "$cert" "$key"
}
migrate(){
  docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges --user 1000:1000 --cpus 1 --memory 256m --pids-limit 64 "${identity_tmp[@]}" \
    -v "$release/servidor-cuentas:/app:ro" -v "$1:/data:rw" "$image" node --input-type=module -e 'import {openAccounts} from "/app/store.mjs";const s=openAccounts("/data/cuentas.sqlite");s.close()'
}
wait_for_http(){
  local url=$1
  for unused in {1..30}; do
    if curl --fail --silent --max-time 2 --output /dev/null "$url"; then
      return 0
    fi
    sleep 1
  done
  printf 'El servicio no terminó de iniciar en %s.\n' "$url" >&2
  return 1
}
prior_id_web=$(docker inspect -f '{{.Id}}' "$web"); prior_id_svc=$(docker inspect -f '{{.Id}}' "$service")
prior_svc_start=$(docker inspect -f '{{.State.StartedAt}}' "$service")
renamed_web=0; renamed_svc=0; started_new_svc=0; stopped_web=0; stopped_svc=0
main_pid=$BASHPID
rollback(){
  rc=$?;trap - ERR
  [[ "$BASHPID" == "$main_pid" ]] || exit "$rc"
  set +e
  # Refuse to restore an older base if an authenticated user wrote after the cutover.
  if [[ "$renamed_web" == 1 ]] && docker inspect "$web" >/dev/null 2>&1; then docker stop "$web" >/dev/null;docker rm "$web" >/dev/null;fi
  if [[ "$renamed_svc" == 1 ]] && docker inspect "$service" >/dev/null 2>&1; then docker stop "$service" >/dev/null;fi
  if [[ "$started_new_svc" == 1 ]] && ! python3 "$compare" "$lab/base-vuelta/cuentas.sqlite" "$newdata/cuentas.sqlite" iguales; then
    echo 'La candidata tuvo cambios. Se conservan las dos bases y los servicios detenidos; conciliar antes de reabrir.' >&2; exit 22
  fi
  if [[ "$renamed_svc" == 1 ]]; then
    if docker inspect "$service" >/dev/null 2>&1;then docker rm "$service" >/dev/null;fi
    docker rename "$priorsvc" "$service"
  fi
  if [[ "$stopped_svc" == 1 ]];then docker start "$service" >/dev/null;fi
  if [[ "$renamed_web" == 1 ]];then docker rename "$priorweb" "$web";fi
  if [[ "$stopped_web" == 1 ]];then docker start "$web" >/dev/null;fi
  echo 'Release fallida; versión anterior preservada. Revisar el directorio de ensayo privado.' >&2;exit "$rc"
}
trap rollback ERR
if [[ "$mode" == completo ]];then
  trial=$(snapshot "$olddata"); restore "$trial" "$lab/original"; mkdir "$lab/ensayo"
  cp "$lab/original/cuentas.sqlite" "$lab/ensayo/cuentas.sqlite"
  migrate "$lab/ensayo"
  python3 "$compare" "$lab/original/cuentas.sqlite" "$lab/ensayo/cuentas.sqlite" migracion
fi
docker stop "$web" >/dev/null; stopped_web=1
docker rename "$web" "$priorweb"; renamed_web=1
if [[ "$mode" == completo ]]; then
  docker stop "$service" >/dev/null; stopped_svc=1
  docker rename "$service" "$priorsvc"; renamed_svc=1
  cold=$(snapshot "$olddata"); restore "$cold" "$newdata"
  python3 "$compare" "$olddata/cuentas.sqlite" "$newdata/cuentas.sqlite" iguales
  migrate "$newdata"; python3 "$compare" "$olddata/cuentas.sqlite" "$newdata/cuentas.sqlite" migracion
  # Exactly the same expiry cleanup the account server runs before accepting traffic.
  docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges --user 1000:1000 --cpus 1 --memory 256m --pids-limit 64 "${identity_tmp[@]}" \
    -v "$release/servidor-cuentas:/app:ro" -v "$newdata:/data:rw" "$image" node --input-type=module -e 'import {openAccounts} from "/app/store.mjs";const s=openAccounts("/data/cuentas.sqlite");s.prune();s.close()'
  initial=$(snapshot "$newdata"); restore "$initial" "$lab/base-vuelta"
  mkdir -p -- "$ops/estado"
  started_new_svc=1
  docker run -d --name "$service" --restart unless-stopped --network host --cap-drop ALL --security-opt no-new-privileges --read-only --user 1000:1000 --cpus 1 --memory 256m --pids-limit 64 "${identity_tmp[@]}" \
    --env-file "$root/service.env" -v "$release/servidor-cuentas:/app:ro" -v "$release/node_modules/nodemailer:/node_modules/nodemailer:ro" \
    -e LEECONTIGO_OPERATIONS_STATUS_FILE=/status/salud.json -v "$ops/estado:/status:ro" \
    -v "$newdata:/data:rw" "$image" node /app/server.mjs >/dev/null
  wait_for_http http://127.0.0.1:4782/healthz
fi
docker run -d --name "$web" --restart unless-stopped --network host --cap-drop ALL --security-opt no-new-privileges --read-only --user 1000:1000 --cpus 1.5 --memory 1g --pids-limit 160 --tmpfs /tmp:rw,nosuid,nodev,size=64m \
  --env-file "$root/web.env" -e LEECONTIGO_RELEASE_COMMIT="$sha" -v "$release:/app:ro" -v "$release/.next/cache:/app/.next/cache:rw" -w /app "$image" node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 4239 >/dev/null
wait_for_http http://127.0.0.1:4239/cuenta
node --disable-warning=ExperimentalWarning "$release/operaciones/salud.mjs" "$ops/copias"
node --input-type=module - "$sha" <<'JS'
const response=await fetch("http://127.0.0.1:4239/api/version",{redirect:"error",signal:AbortSignal.timeout(8000)});
const status=await response.json();
if(!response.ok || status.product!=="LeeContigo" || status.commit!==process.argv[2]) process.exit(1);
console.log("La web ejecuta el SHA autorizado.");
JS
test "$(docker inspect -f '{{.Id}} {{.State.StartedAt}}' "$bridge")" = "$bridge_before"
if [[ "$mode" == solo-web ]];then
  test "$(docker inspect -f '{{.Id}}' "$service")" = "$prior_id_svc"
  test "$(docker inspect -f '{{.State.StartedAt}}' "$service")" = "$prior_svc_start"
fi
trap - ERR
[[ "$(docker inspect -f '{{.Id}}' "$priorweb")" == "$prior_id_web" ]];docker rm "$priorweb" >/dev/null
if [[ "$renamed_svc" == 1 ]];then
  [[ "$(docker inspect -f '{{.Id}}' "$priorsvc")" == "$prior_id_svc" ]];docker rm "$priorsvc" >/dev/null
fi
rm -r -- "$lab"
printf 'Release %s publicada en beta (%s).\n' "$sha" "$mode"
