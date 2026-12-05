#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
if [[ $# != 2 || ! $1 =~ ^([1-9]|[1-3][0-9]|4[0-8])$ || ! $2 =~ ^[0-9]{1,4}$ ]] || (( 10#$2 < 8 || 10#$2 > 1200 )); then
  echo 'Uso: ensayar-carga.sh COLEGIOS(1–48) SEGUNDOS(8–1200)' >&2
  exit 2
fi
schools=$1; seconds=$((10#$2))
repo=$(cd -- "$(dirname -- "$0")/.." && pwd -P)
image=node@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f
lab=$(mktemp -d /tmp/leecontigo-carga-XXXXXXXX)
name="leecontigo-lab-${lab##*-}"
cleanup() {
  docker stop --time 5 "$name" >/dev/null 2>&1 || true
  docker logs "$name" 2>&1 | sed -n '/^Métricas de conexiones: /p' || true
  docker rm -f "$name" >/dev/null 2>&1 || true
  rm -r -- "$lab"
}
trap cleanup EXIT
mkdir "$lab/data"
cat > "$lab/start-identity.mjs" <<'JS'
import { readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { identityServer } from "./servidor-cuentas/server.mjs";
import { openAccounts } from "./servidor-cuentas/store.mjs";

let manifest;
for (let i = 0; i < 3000 && !manifest; i++) {
  try {
    manifest = JSON.parse(await readFile("/lab/identity-load.json", "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    await sleep(100);
  }
}
if (!manifest || !/^\/lab\/leecontigo-carga-[a-z0-9]+\/colegio-ficticio\.sqlite$/i.test(manifest.filename) ||
    !/^[a-f0-9]{64}$/.test(manifest.secret) || ![0, 60_000, 120_000].includes(manifest.clockOffset))
  throw new Error("El manifiesto del ensayo es inválido.");
const store = openAccounts(manifest.filename, () => Date.now() + manifest.clockOffset, null, {
  realReadersEnabled: false,
  schoolReadersEnabled: false,
});
store.prune();
const server = identityServer(store, manifest.secret);
let activeConnections = 0;
let peakConnections = 0;
let droppedConnections = 0;
server.on("connection", (socket) => {
  activeConnections++;
  peakConnections = Math.max(peakConnections, activeConnections);
  socket.on("close", () => { activeConnections--; });
});
server.on("drop", () => { droppedConnections++; });
const maintenance = setInterval(() => store.prune(), 60_000).unref();
server.on("close", () => { clearInterval(maintenance); store.close(); });
process.once("SIGTERM", () => {
  console.log(`Métricas de conexiones: ${JSON.stringify({ peakConnections, droppedConnections })}`);
  server.close();
});
server.listen(4782, "127.0.0.1");
JS
shared=(--read-only --cap-drop ALL --security-opt no-new-privileges --user "$(id -u):$(id -g)" --pids-limit 64
  --tmpfs /tmp:rw,nosuid,nodev,noexec,size=64m,mode=1777 -e TMPDIR=/lab
  -v "$lab/data:/lab:rw" -v "$repo/servidor-cuentas:/app/servidor-cuentas:ro" -w /app)
docker run -d --name "$name" --network none --cpus 1 --memory 256m "${shared[@]}" \
  -v "$lab/start-identity.mjs:/app/start-identity.mjs:ro" "$image" node /app/start-identity.mjs >/dev/null
timeout --signal=TERM --kill-after=15s "$((seconds + 240))s" \
  docker run --rm --network "container:$name" --cpus 2 --memory 512m "${shared[@]}" \
  -e LEECONTIGO_REAL_READERS_ENABLED=0 -e LEECONTIGO_SCHOOL_READERS_ENABLED=0 \
  -e LEECONTIGO_LOAD_SEPARATE_SERVER=1 -e LEECONTIGO_LOAD_SCHOOLS="$schools" -e LEECONTIGO_LOAD_SECONDS="$seconds" \
  -v "$repo/tests/identity-load.test.ts:/app/tests/identity-load.test.ts:ro" "$image" \
  node --experimental-strip-types --test --test-name-pattern='carga sostenida' tests/identity-load.test.ts
