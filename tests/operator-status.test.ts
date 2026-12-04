import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { accountMailer } from "../servidor-cuentas/mail.mjs";
import { operatorStatus } from "../servidor-cuentas/operator-status.mjs";

test("la supervisión publica solo comprobaciones vigentes del host y la configuración de correo", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "lee-monitor-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, "salud.json");
  const env = { LEECONTIGO_OPERATIONS_STATUS_FILE: file };
  const now = Date.UTC(2026, 10, 10, 12);
  const checks = {
    cuentas: { ok: true, ms: 5 },
    sesionPrivada: { ok: true, ms: 5 },
    accesoEstudiante: { ok: true, ms: 5 },
    puenteProtegido: { ok: true, ms: 5 },
    respaldo24h: { ok: false, ms: 5 },
    espacioDisco: { ok: true, ms: 5 },
    etiquetaPrivada: { ok: true, ms: 5 },
  };
  await writeFile(
    file,
    JSON.stringify({ at: new Date(now).toISOString(), ok: true, checks }),
  );
  const mailer = accountMailer({
    LEECONTIGO_SMTP_ENABLED: "1",
    LEECONTIGO_SELF_SERVICE_MAIL: "1",
    LEECONTIGO_SMTP_HOST: "smtp.example.invalid",
    LEECONTIGO_SMTP_USER: "cuentas@example.invalid",
    LEECONTIGO_SMTP_PASSWORD: "una clave de configuración ficticia",
    LEECONTIGO_MAIL_FROM: "cuentas@example.invalid",
    LEECONTIGO_APP_ORIGIN: "https://leer.example.invalid",
  });
  assert.ok(mailer);
  const current = operatorStatus(mailer, now, env);
  assert.deepEqual(current, {
    mail: { transport: "smtp", accountNotices: true },
    monitor: {
      state: "attention",
      checkedAt: now,
      checks: {
        cuentas: true,
        sesionPrivada: true,
        accesoEstudiante: true,
        puenteProtegido: true,
        respaldo24h: false,
        espacioDisco: true,
      },
    },
  });
  assert.deepEqual(operatorStatus(mailer, now + 16 * 60_000, env).monitor, {
    state: "stale",
    checkedAt: now,
    checks: {},
  });
  const unavailable = { state: "unavailable", checkedAt: null, checks: {} };
  assert.deepEqual(
    operatorStatus(null, now - 61_000, env).monitor,
    unavailable,
  );
  await writeFile(file, "JSON incompleto");
  assert.deepEqual(operatorStatus(null, now, env), {
    mail: { transport: "none", accountNotices: false },
    monitor: unavailable,
  });
  await rm(file);
  assert.deepEqual(operatorStatus(null, now, env).monitor, unavailable);
});
