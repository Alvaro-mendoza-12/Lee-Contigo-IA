import test from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import {
  mkdir,
  mkdtemp,
  copyFile,
  readFile,
  writeFile,
  rm,
  readdir,
  symlink,
  utimes,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import type { AddressInfo } from "node:net";
import {
  createBackup,
  custodyBackup,
  restoreBackup,
  verifyDatabase,
  archivePattern,
} from "../operaciones/respaldo.mjs";
import { mountIdentity } from "../operaciones/custodia.mjs";
import { inspectBeta } from "../operaciones/salud.mjs";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";
import { identityServer } from "../servidor-cuentas/server.mjs";

test("la migración de v11 conserva las observaciones y admite los nuevos apoyos", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-observaciones-v11-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "cuentas.sqlite");
  openAccounts(path).close();
  const previous = new DatabaseSync(path);
  try {
    previous.exec(`
      ALTER TABLE learning_materials DROP COLUMN format;
      PRAGMA foreign_keys=ON;
      DROP TABLE reading_follow_up_locations;
      DROP TABLE workshop_observations;
      DROP TABLE reading_follow_up_observations;
      DROP TABLE reading_follow_ups;
      DROP TABLE reading_task_answers;
      DROP TABLE workshop_assignments;
      DROP TABLE reading_week_observations;
      CREATE TABLE reading_week_observations (
        profile_id TEXT NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
        week_id TEXT NOT NULL,
        skill TEXT NOT NULL CHECK (skill IN ('sonidos','vocabulario','evidencia')),
        support TEXT NOT NULL CHECK (support IN ('juntos','independiente')),
        PRIMARY KEY(profile_id,week_id,skill)
      ) STRICT;
      INSERT INTO workspaces(id,name,kind,created_at) VALUES('familia','Ficticia','family',1);
      INSERT INTO learning_profiles(id,workspace_id,alias,level) VALUES('p','familia','Ceibo','fluidez');
      INSERT INTO reading_week_observations VALUES
        ('p','2026-11-23','vocabulario','juntos'),
        ('p','2026-11-30','evidencia','independiente');
      PRAGMA user_version=11;
    `);
  } finally {
    previous.close();
  }
  const migrated = join(dir, "migrada.sqlite");
  await copyFile(path, migrated);
  openAccounts(migrated).close();
  openAccounts(migrated).close();
  const latest = new DatabaseSync(migrated);
  try {
    assert.equal(latest.prepare("PRAGMA user_version").get()?.user_version, 20);
    assert.deepEqual(latest.prepare("SELECT id FROM workshop_assignments").all(), []);
    const rows = () => latest
      .prepare("SELECT skill,support FROM reading_week_observations ORDER BY week_id")
      .all().map(({ skill, support }) => ({ skill, support }));
    assert.deepEqual(rows(), [
      { skill: "vocabulario", support: "juntos" },
      { skill: "evidencia", support: "independiente" },
    ]);
    const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (spawnSync(python, ["--version"], { windowsHide: true }).status === 0) {
      const script = fileURLToPath(new URL("../operaciones/comparar-bases.py", import.meta.url));
      const check = () => execFileSync(python, [script, path, migrated, "migracion"], {
        windowsHide: true, stdio: "pipe", timeout: 10000,
      });
      assert.doesNotThrow(check);
      latest.exec("INSERT INTO workshop_assignments VALUES ('taller','p','fluidez','nuevo',1,NULL)");
      assert.throws(check);
      latest.exec("DELETE FROM workshop_assignments");
      latest.exec("UPDATE reading_week_observations SET support='en_proceso' WHERE skill='vocabulario'");
      assert.throws(check);
      latest.exec("UPDATE reading_week_observations SET support='juntos' WHERE skill='vocabulario'");
    }
    latest.exec("PRAGMA foreign_keys=ON; INSERT INTO reading_week_observations VALUES ('p','2026-12-07','escritura','en_proceso')");
    latest.exec("INSERT INTO workshop_assignments VALUES ('taller','p','fluidez','nuevo',1,NULL)");
    assert.deepEqual(rows()[2], { skill: "escritura", support: "en_proceso" });
    latest.exec("DELETE FROM learning_profiles WHERE id='p'");
    assert.deepEqual(rows(), []);
    assert.deepEqual(latest.prepare("SELECT id FROM workshop_assignments").all(), []);
  } finally {
    latest.close();
  }
});

test("la migración de v13 conserva los intentos y deja vacías las respuestas anteriores", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-respuestas-v13-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "anterior.sqlite");
  const migrated = join(dir, "migrada.sqlite");
  openAccounts(path).close();
  const previous = new DatabaseSync(path);
  try {
    previous.exec(`
      ALTER TABLE learning_materials DROP COLUMN format;
      DROP TABLE reading_follow_up_locations;
      DROP TABLE workshop_observations;
      DROP TABLE reading_follow_up_observations;
      DROP TABLE reading_follow_ups;
      DROP TABLE reading_task_answers;
      INSERT INTO workspaces(id,name,kind,created_at) VALUES('familia','Ficticia','family',1);
      INSERT INTO learning_profiles(id,workspace_id,alias,level) VALUES('p','familia','Ceibo','fluidez');
      INSERT INTO learning_materials(id,workspace_id,title,passage,question,choices,correct,hint,level,rights_at)
        VALUES('m','familia','Lectura','Hay una flor.','¿Qué hay?','["Una flor","Un árbol","Una nube"]',0,'Relee.','fluidez',1);
      INSERT INTO learning_tasks(id,profile_id,material_id,attempts,understood,completed_at) VALUES('t','p','m',2,1,20);
      PRAGMA user_version=13;
    `);
  } finally {
    previous.close();
  }
  await copyFile(path, migrated);
  openAccounts(migrated).close();
  const current = new DatabaseSync(migrated);
  try {
    assert.equal(current.prepare("PRAGMA user_version").get()?.user_version, 20);
    assert.deepEqual({...current.prepare("SELECT attempts,understood,completed_at FROM learning_tasks WHERE id='t'").get()}, {
      attempts: 2, understood: 1, completed_at: 20,
    });
    assert.deepEqual(current.prepare("SELECT * FROM reading_task_answers").all(), []);
    const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (spawnSync(python, ["--version"], { windowsHide: true }).status === 0) {
      const script = fileURLToPath(new URL("../operaciones/comparar-bases.py", import.meta.url));
      const check = () => execFileSync(python, [script, path, migrated, "migracion"], {
        windowsHide: true, stdio: "pipe", timeout: 10000,
      });
      assert.doesNotThrow(check);
      current.exec("INSERT INTO reading_task_answers VALUES ('t',0,2)");
      assert.throws(check);
    }
  } finally {
    current.close();
  }
});

test("la migración de v14 conserva las respuestas y parte sin seguimientos", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-seguimiento-v14-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "anterior.sqlite");
  const next = join(dir, "siguiente.sqlite");
  openAccounts(path).close();
  const previous = new DatabaseSync(path);
  try {
    previous.exec(`
      ALTER TABLE learning_materials DROP COLUMN format;
      DROP TABLE reading_follow_up_locations;
      DROP TABLE workshop_observations;
      DROP TABLE reading_follow_up_observations;
      DROP TABLE reading_follow_ups;
      INSERT INTO workspaces(id,name,kind,created_at) VALUES('familia','Ficticia','family',1);
      INSERT INTO learning_profiles(id,workspace_id,alias,level) VALUES('p','familia','Ceibo','fluidez');
      INSERT INTO learning_materials(id,workspace_id,title,passage,question,choices,correct,hint,level,rights_at)
        VALUES('m','familia','Lectura','Hay una flor.','¿Qué hay?','["Una flor","Un árbol","Una nube"]',0,'Relee.','fluidez',1);
      INSERT INTO learning_tasks(id,profile_id,material_id,attempts,understood,completed_at) VALUES('t','p','m',1,1,20),('n','p','m',0,0,NULL);
      INSERT INTO reading_task_answers VALUES('t',0,0);
      PRAGMA user_version=14;
    `);
  } finally {
    previous.close();
  }
  await copyFile(path, next);
  openAccounts(next).close();
  const current = new DatabaseSync(next);
  try {
    assert.equal(current.prepare("PRAGMA user_version").get()?.user_version, 20);
    assert.equal(current.prepare("SELECT choice FROM reading_task_answers WHERE task_id='t'").get()?.choice, 0);
    assert.deepEqual(current.prepare("SELECT * FROM reading_follow_ups").all(), []);
    const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (spawnSync(python, ["--version"], { windowsHide: true }).status === 0) {
      const script = fileURLToPath(new URL("../operaciones/comparar-bases.py", import.meta.url));
      const check = () => execFileSync(python, [script, path, next, "migracion"], { windowsHide: true, stdio: "pipe", timeout: 10000 });
      assert.doesNotThrow(check);
      current.exec("INSERT INTO reading_follow_ups VALUES('n','t',1800)");
      assert.throws(check);
    }
  } finally {
    current.close();
  }
});

test("la migración de v15 conserva las lecturas previstas y exige la tabla de observación en la copia", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-observacion-v15-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const before = join(dir, "anterior.sqlite");
  const after = join(dir, "migrada.sqlite");
  openAccounts(before).close();
  const previous = new DatabaseSync(before);
  try {
    previous.exec(`
      ALTER TABLE learning_materials DROP COLUMN format;
      PRAGMA foreign_keys=ON;
      DROP TABLE reading_follow_up_locations;
      DROP TABLE workshop_observations;
      DROP TABLE reading_follow_up_observations;
      INSERT INTO workspaces(id,name,kind,created_at) VALUES('familia','Ficticia','family',1);
      INSERT INTO learning_profiles(id,workspace_id,alias,level) VALUES('p','familia','Ceibo','fluidez');
      INSERT INTO learning_materials(id,workspace_id,title,passage,question,choices,correct,hint,level,rights_at) VALUES
        ('a','familia','La planta','Hay una flor.','¿Qué hay?','["Una flor","Un árbol","Una nube"]',0,'Relee.','fluidez',1),
        ('b','familia','La sombra','Hay un árbol.','¿Qué hay?','["Una flor","Un árbol","Una nube"]',1,'Relee.','fluidez',1);
      INSERT INTO learning_tasks(id,profile_id,material_id,attempts,understood,completed_at) VALUES
        ('first','p','a',2,1,20),('later','p','b',0,0,NULL);
      INSERT INTO reading_follow_ups VALUES('later','first',1800);
      PRAGMA user_version=15;
    `);
  } finally {
    previous.close();
  }
  await copyFile(before, after);
  openAccounts(after).close();
  openAccounts(after).close();
  assert.equal(verifyDatabase(after), 20);
  const migrated = new DatabaseSync(after);
  try {
    assert.deepEqual({ ...migrated.prepare("SELECT * FROM reading_follow_ups").get() }, {
      task_id: "later", baseline_task_id: "first", opens_at: 1800,
    });
    assert.deepEqual(migrated.prepare("SELECT * FROM reading_follow_up_observations").all(), []);
    const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (spawnSync(python, ["--version"], { windowsHide: true }).status === 0) {
      const script = fileURLToPath(new URL("../operaciones/comparar-bases.py", import.meta.url));
      const check = () => execFileSync(python, [script, before, after, "migracion"], {
        windowsHide: true, stdio: "pipe", timeout: 10000,
      });
      assert.doesNotThrow(check);
      migrated.exec("INSERT INTO reading_follow_up_observations VALUES ('later','baseline','juntos',50)");
      assert.throws(check);
    }
    migrated.exec("DROP TABLE reading_follow_up_observations");
    assert.throws(() => verifyDatabase(after), /base_invalida/);
  } finally {
    migrated.close();
  }
});

test("la migración de v16 conserva las prácticas y el respaldo exige sus observaciones", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-taller-v16-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const before = join(dir, "anterior.sqlite");
  const after = join(dir, "migrada.sqlite");
  openAccounts(before).close();
  const previous = new DatabaseSync(before);
  try {
    previous.exec(`
      ALTER TABLE learning_materials DROP COLUMN format;
      PRAGMA foreign_keys=ON;
      DROP TABLE reading_follow_up_locations;
      DROP TABLE workshop_observations;
      INSERT INTO workspaces(id,name,kind,created_at) VALUES('familia','Ficticia','family',1);
      INSERT INTO learning_profiles(id,workspace_id,alias,level) VALUES('p','familia','Ceibo','fluidez');
      INSERT INTO workshop_assignments VALUES('primera','p','fluidez','primera',10,20);
      INSERT INTO workshop_assignments VALUES('nuevo','p','fluidez','nuevo',12,NULL);
      PRAGMA user_version=16;
    `);
  } finally {
    previous.close();
  }
  await copyFile(before, after);
  openAccounts(after).close();
  openAccounts(after).close();
  assert.equal(verifyDatabase(before), 16);
  assert.equal(verifyDatabase(after), 20);
  const migrated = new DatabaseSync(after);
  try {
    assert.deepEqual(
      migrated.prepare("SELECT completed_at FROM workshop_assignments ORDER BY assigned_at").all().map(({ completed_at }) => completed_at),
      [20, null],
    );
    assert.deepEqual(migrated.prepare("SELECT * FROM workshop_observations").all(), []);
    const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (spawnSync(python, ["--version"], { windowsHide: true }).status === 0) {
      const script = fileURLToPath(new URL("../operaciones/comparar-bases.py", import.meta.url));
      const check = () => execFileSync(python, [script, before, after, "migracion"], {
        windowsHide: true, stdio: "pipe", timeout: 10000,
      });
      assert.doesNotThrow(check);
      migrated.exec("INSERT INTO workshop_observations VALUES('primera','reading','juntos',30)");
      assert.throws(check);
    }
    migrated.exec("DROP TABLE workshop_observations");
    assert.throws(() => verifyDatabase(after), /base_invalida/);
  } finally {
    migrated.close();
  }
});

test("la migración de v17 conserva las explicaciones y el respaldo exige las localizaciones", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-localizacion-v17-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const before = join(dir, "anterior.sqlite");
  const after = join(dir, "migrada.sqlite");
  openAccounts(before).close();
  const previous = new DatabaseSync(before);
  try {
    previous.exec(`
      ALTER TABLE learning_materials DROP COLUMN format;
      PRAGMA foreign_keys=ON;
      DROP TABLE reading_follow_up_locations;
      INSERT INTO workspaces(id,name,kind,created_at) VALUES('familia','Ficticia','family',1);
      INSERT INTO learning_profiles(id,workspace_id,alias,level) VALUES('p','familia','Ceibo','fluidez');
      INSERT INTO learning_materials(id,workspace_id,title,passage,question,choices,correct,hint,level,rights_at) VALUES
        ('a','familia','La planta','Hay una flor.','¿Qué hay?','["Una flor","Un árbol","Una nube"]',0,'Relee.','fluidez',1),
        ('b','familia','La sombra','Hay un árbol.','¿Qué hay?','["Una flor","Un árbol","Una nube"]',1,'Relee.','fluidez',1);
      INSERT INTO learning_tasks(id,profile_id,material_id,attempts,understood,completed_at) VALUES
        ('first','p','a',1,1,20),('later','p','b',1,1,1200);
      INSERT INTO reading_follow_ups VALUES('later','first',1000);
      INSERT INTO reading_follow_up_observations VALUES('later','baseline','juntos',30);
      PRAGMA user_version=17;
    `);
  } finally {
    previous.close();
  }
  assert.equal(verifyDatabase(before), 17);
  await copyFile(before, after);
  openAccounts(after).close();
  openAccounts(after).close();
  assert.equal(verifyDatabase(after), 20);
  const migrated = new DatabaseSync(after);
  try {
    assert.deepEqual({ ...migrated.prepare("SELECT * FROM reading_follow_up_observations").get() }, {
      follow_up_id: "later", moment: "baseline", support: "juntos", observed_at: 30,
    });
    assert.deepEqual(migrated.prepare("SELECT * FROM reading_follow_up_locations").all(), []);
    const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (spawnSync(python, ["--version"], { windowsHide: true }).status === 0) {
      const script = fileURLToPath(new URL("../operaciones/comparar-bases.py", import.meta.url));
      const check = () => execFileSync(python, [script, before, after, "migracion"], {
        windowsHide: true, stdio: "pipe", timeout: 10000,
      });
      assert.doesNotThrow(check);
      migrated.exec("INSERT INTO reading_follow_up_locations VALUES('later','baseline','independiente',35)");
      assert.throws(check);
    }
    migrated.exec("DROP TABLE reading_follow_up_locations");
    assert.throws(() => verifyDatabase(after), /base_invalida/);
  } finally {
    migrated.close();
  }
});

test("la migración de v18 conserva los ejercicios y el respaldo exige el formato de material", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-libros-v18-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const before = join(dir, "anterior.sqlite");
  const after = join(dir, "migrada.sqlite");
  openAccounts(before).close();
  const previous = new DatabaseSync(before);
  try {
    previous.exec(`
      ALTER TABLE learning_materials DROP COLUMN format;
      INSERT INTO workspaces(id,name,kind,created_at)
        VALUES('colegio','Colegio ficticio','school',1);
      INSERT INTO learning_materials(id,workspace_id,title,passage,question,choices,correct,hint,level,rights_at)
        VALUES('a','colegio','La planta','Hay una flor.','¿Qué hay?','["Una flor","Un árbol","Una nube"]',0,'Relee.','fluidez',1);
      PRAGMA user_version=18;
    `);
  } finally {
    previous.close();
  }

  assert.equal(verifyDatabase(before), 18);
  await copyFile(before, after);
  openAccounts(after).close();
  openAccounts(after).close();
  assert.equal(verifyDatabase(after), 20);
  const migrated = new DatabaseSync(after);
  try {
    assert.deepEqual({
      ...migrated.prepare("SELECT title,question,correct,format FROM learning_materials WHERE id='a'").get(),
    }, { title: "La planta", question: "¿Qué hay?", correct: 0, format: null });
    const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (spawnSync(python, ["--version"], { windowsHide: true }).status === 0) {
      const script = fileURLToPath(new URL("../operaciones/comparar-bases.py", import.meta.url));
      const check = () => execFileSync(python, [script, before, after, "migracion"], {
        windowsHide: true, stdio: "pipe", timeout: 10000,
      });
      assert.doesNotThrow(check);
      migrated.exec("UPDATE learning_materials SET format='book' WHERE id='a'");
      assert.throws(check);
      migrated.exec("UPDATE learning_materials SET format=NULL WHERE id='a'");
      assert.doesNotThrow(check);
    }
    migrated.exec("ALTER TABLE learning_materials DROP COLUMN format");
    assert.throws(() => verifyDatabase(after), /base_invalida/);
  } finally {
    migrated.close();
  }
});

test("la migración de v19 conserva cuentas y lectores y parte sin cuentas directas", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-cuentas-v19-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const before = join(dir, "anterior.sqlite");
  const after = join(dir, "migrada.sqlite");
  const clock = Date.UTC(2026, 11, 1, 15);
  const email = "titular@example.test";
  const password = "Clave ficticia de prueba";
  const store = openAccounts(before, () => clock, null);
  let session: { subject: string; sessionToken: string };
  let workspaceId: string;
  let profileId: string;
  try {
    session = await store.execute("register", {
      email, password, adult: true, ...registrationPolicies, inviteCode: store.issue("invite", email),
    });
    ({ workspaceId } = await store.execute("workspace", {
      sessionToken: session.sessionToken, operation: "create", input: { name: "Familia ficticia", kind: "family" },
    }));
    store.grantPilot({ workspaceId, seats: 3, days: 30, reference: "MIG-20", operator: "PRUEBAS" });
    ({ id: profileId } = await store.execute("learning", {
      sessionToken: session.sessionToken,
      operation: "profile",
      input: { workspaceId, alias: "Ceibo", level: "fluidez", synthetic: true },
    }));
  } finally {
    store.close();
  }
  const previous = new DatabaseSync(before);
  try {
    previous.exec("DROP TABLE reader_credentials; DROP TABLE account_temporary_passwords; PRAGMA user_version=19;");
  } finally {
    previous.close();
  }
  assert.equal(verifyDatabase(before), 19);
  await copyFile(before, after);
  openAccounts(after, () => clock, null).close();
  const migrated = openAccounts(after, () => clock, null);
  try {
    assert.deepEqual(await migrated.execute("session", { sessionToken: session.sessionToken }), {
      subject: session.subject,
    });
    const { profiles } = await migrated.execute("learning", {
      sessionToken: session.sessionToken, operation: "dashboard", input: { workspaceId },
    });
    assert.deepEqual(profiles.map(({ id, alias }: { id: string; alias: string }) => ({ id, alias })), [
      { id: profileId, alias: "Ceibo" },
    ]);
    assert.equal(Object.hasOwn(profiles[0], "username"), false);
  } finally {
    migrated.close();
  }
  assert.equal(verifyDatabase(after), 20);
  const current = new DatabaseSync(after);
  try {
    assert.deepEqual(current.prepare("SELECT * FROM reader_credentials").all(), []);
    assert.deepEqual(current.prepare("SELECT * FROM account_temporary_passwords").all(), []);
    const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (spawnSync(python, ["--version"], { windowsHide: true }).status === 0) {
      const script = fileURLToPath(new URL("../operaciones/comparar-bases.py", import.meta.url));
      const check = () => execFileSync(python, [script, before, after, "migracion"], {
        windowsHide: true, stdio: "pipe", timeout: 10000,
      });
      assert.doesNotThrow(check);
      current.prepare("INSERT INTO account_temporary_passwords VALUES(?,1)").run(session.subject);
      assert.throws(check);
      current.exec("DELETE FROM account_temporary_passwords");
      current
        .prepare("INSERT INTO reader_credentials VALUES(?,'ceibo',x'00',x'00',NULL,1)")
        .run(profileId);
      assert.throws(check);
      current.exec("DELETE FROM reader_credentials");
      assert.doesNotThrow(check);
    }
    current.exec("DROP TABLE reader_credentials");
    assert.throws(() => verifyDatabase(after), /base_invalida/);
  } finally {
    current.close();
  }
});


test("el comparador exige la revocación exacta de las credenciales estudiantiles de v3", async (t) => {
  const python =
    process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
  if (
    process.platform === "win32" &&
    !process.env.PYTHON &&
    spawnSync(python, ["--version"], { windowsHide: true }).status !== 0
  ) {
    t.skip(
      "El servidor y CI usan Linux con Python 3. En Windows define PYTHON para ejecutar esta prueba.",
    );
    return;
  }
  const dir = await mkdtemp(join(tmpdir(), "lectura-migracion-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const source = join(dir, "anterior.sqlite"),
    candidate = join(dir, "candidata.sqlite");
  openAccounts(source).close();
  const fixture = new DatabaseSync(source);
  try {
    fixture.exec(`
      ALTER TABLE learning_materials DROP COLUMN format;
      ALTER TABLE learning_profiles DROP COLUMN synthetic_declared_by;
      ALTER TABLE learning_profiles DROP COLUMN synthetic_declared_at;
      ALTER TABLE workspaces DROP COLUMN personal;
      DROP TABLE account_policy_acceptances;
      DROP TABLE account_welcomes;
      DROP TABLE parent_consent_codes;
      DROP TABLE parent_consents;
      DROP TABLE school_consent_codes;
      DROP TABLE school_consents;
      DROP TABLE school_consent_approvals;
      INSERT INTO workspaces VALUES('familia','Ficticia','family',0,1);
      INSERT INTO learning_profiles(id,workspace_id,alias,level,entry_hash,entry_until,session_hash,session_until) VALUES
      ('entrada','familia','Entrada','lectura','huella-entrada',88,NULL,77),
      ('sesion','familia','Sesión','lectura',NULL,99,'huella-sesion',66),
      ('sin-huella','familia','Caducidad sin huella','lectura',NULL,55,NULL,NULL);
      PRAGMA user_version=3;`);
  } finally {
    fixture.close();
  }
  await copyFile(source, candidate);
  openAccounts(candidate).close();
  const script = fileURLToPath(
    new URL("../operaciones/comparar-bases.py", import.meta.url),
  );
  const check = () =>
    execFileSync(python, [script, source, candidate, "migracion"], {
      windowsHide: true,
      stdio: "pipe",
      timeout: 10000,
    });
  assert.doesNotThrow(check);
  const changed = new DatabaseSync(candidate);
  try {
    for (const update of [
      "entry_hash='restaurada'",
      "entry_until=88",
      "session_hash='restaurada'",
      "session_until=66",
      "alias='Diferente'",
      "synthetic_declared_at=1",
    ]) {
      changed.exec(
        "BEGIN; UPDATE learning_profiles SET " +
          update +
          " WHERE id='entrada'; COMMIT",
      );
      assert.throws(check);
      changed.exec(
        "UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL,alias='Entrada',synthetic_declared_at=NULL WHERE id='entrada'",
      );
    }
    changed.exec(
      "UPDATE learning_profiles SET entry_until=NULL WHERE id='sin-huella'",
    );
    assert.throws(check);
  } finally {
    changed.close();
  }
});

test("48 peticiones HTTP simultáneas conservan las sesiones y una sola creación de espacio", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-http-carga-"));
  const store = openAccounts(join(dir, "ficticio.sqlite"));
  const secret = "a".repeat(64);
  const service = identityServer(store, secret);
  try {
    await new Promise<void>((done) => service.listen(0, "127.0.0.1", done));
    const origin =
      "http://127.0.0.1:" + (service.address() as AddressInfo).port;
    const email = "carga@example.invalid";
    const adult = await store.execute("register", {
      email,
      password: "Ensayo de clase ficticia.",
      adult: true,
      ...registrationPolicies,
      inviteCode: store.issue("invite", email),
    });
    const durations: number[] = [];
    const workspaceIds = new Set<string>();
    await Promise.all(
      Array.from({ length: 48 }, async (_, i) => {
        const start = performance.now();
        const isRead = i % 2 === 0;
        const payload = isRead
          ? { sessionToken: adult.sessionToken }
          : {
              sessionToken: adult.sessionToken,
              operation: "create",
              input: { kind: "school", name: "Escuela de ensayo" },
            };
        const r = await fetch(
          origin + "/v1/" + (isRead ? "session" : "workspace"),
          {
            method: "POST",
            headers: {
              Authorization: "Bearer " + secret,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(10000),
          },
        );
        assert.equal(r.status, 200);
        const result = await r.json();
        if (isRead) assert.equal(result.subject, adult.subject);
        else workspaceIds.add(result.workspaceId);
        durations.push(performance.now() - start);
      }),
    );
    assert.equal(workspaceIds.size, 1);
    assert.equal(durations.length, 48);
    durations.sort((a, b) => a - b);
    t.diagnostic(
      "Carga sintética local. 48/48 respuestas correctas, p95 " +
        Math.round(durations[Math.ceil(0.95 * durations.length) - 1]) +
        " ms.",
    );
  } finally {
    await new Promise<void>((done) => service.close(() => done()));
    store.close();
    await rm(dir, { recursive: true, force: true });
  }
});

const execute = promisify(execFile);
const openssl =
  process.platform === "win32"
    ? ([
        join(
          process.env.ProgramFiles || "C:/Program Files",
          "Git",
          "usr",
          "bin",
          "openssl.exe",
        ),
        join(
          process.env.ProgramFiles || "C:/Program Files",
          "Git",
          "mingw64",
          "bin",
          "openssl.exe",
        ),
      ].find(existsSync) ?? "openssl")
    : "openssl";

test("la custodia reconoce solo el montaje exacto y conserva su identidad tras remontarlo", () => {
  const folder = "/mnt/copia externa";
  const rootMount = "15 10 8:0 / / rw - ext4 /dev/root rw";
  const externalMount = String.raw`31 15 0:50 / /mnt/copia\040externa rw - nfs4 respaldo:/copias rw`;
  const fdinfo = "pos:\t0\nflags:\t0100000\nmnt_id:\t31\n";
  const identity = (mount: string) => mountIdentity(folder, fdinfo, `${rootMount}\n${mount}`, 1n, 2n);
  const approved = identity(externalMount);
  assert.match(approved, /^[a-f0-9]{64}$/);
  assert.equal(
    mountIdentity(folder, fdinfo.replace("31", "99"), externalMount.replace("31", "99"), 3n, 4n),
    approved,
  );
  assert.notEqual(identity(externalMount.replace("respaldo:/copias", "otro:/copias")), approved);
  assert.notEqual(identity(externalMount.replace("0:50 / ", "0:50 /otro ")), approved);
  assert.throws(() => identity(""), /montaje_de_custodia_invalido/);
  assert.throws(() => mountIdentity(folder, fdinfo, `${rootMount}\n${externalMount}`, 1n, 1n), /montaje_de_custodia_invalido/);
  assert.throws(() => mountIdentity(folder, fdinfo.replace("31", "15"), `${rootMount}\n${externalMount}`, 1n, 2n), /montaje_de_custodia_invalido/);
});

test("snapshot WAL cifrado, custodia verificada y restauración aislada", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-copia-"));
  const cleanup: { close?: () => void } = {};
  t.after(async () => {
    cleanup.close?.();
    await rm(dir, { recursive: true, force: true });
  });
  const cert = join(dir, "cert.pem"),
    key = join(dir, "test.key");
  execFileSync(
    openssl,
    [
      "req",
      "-new",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=Ficticio",
      "-keyout",
      key,
      "-out",
      cert,
    ],
    { stdio: "ignore", windowsHide: true },
  );
  const source = join(dir, "live.sqlite"),
    copies = join(dir, "copias");
  const owner = openAccounts(source);
  cleanup.close = () => owner.close();
  const email = "solo-ejemplo@example.test";
  const adult = await owner.execute("register", {
    email,
    password: "Credencial ficticia de prueba",
    adult: true,
    ...registrationPolicies,
    inviteCode: owner.issue("invite", email),
  });
  const archive = await createBackup(source, copies, cert, openssl);
  assert.match(archive.name, archivePattern);
  assert.deepEqual(await readdir(copies), [archive.name]);
  const cipher = join(copies, archive.name);
  const bytes = await readFile(cipher);
  assert.equal(bytes.includes(Buffer.from("SQLite format 3")), false);
  assert.equal(bytes.includes(Buffer.from(email)), false);
  const custody = join(dir, "custodia");
  await mkdir(custody);
  await assert.rejects(
    custodyBackup(cipher, copies, openssl),
    /destino_de_custodia_invalido/,
  );
  await assert.rejects(custodyBackup(cipher, join(dir, "no_montado"), openssl));
  const sameDirectory = join(dir, "alias_de_copias");
  await symlink(copies, sameDirectory, "junction");
  await assert.rejects(
    custodyBackup(cipher, sameDirectory, openssl),
    /destino_de_custodia_invalido/,
  );

  const expected = {
    name: archive.name,
    bytes: archive.bytes,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
  const writes = await Promise.all([
    custodyBackup(cipher, custody, openssl),
    custodyBackup(cipher, custody, openssl),
  ]);
  assert.deepEqual(writes.map((write) => write.status).sort(), [
    "copiada",
    "ya_presente",
  ]);
  for (const result of writes)
    assert.deepEqual(result, { ...expected, status: result.status });
  const retained = join(custody, archive.name);
  assert.deepEqual(await readdir(custody), [archive.name]);
  assert.deepEqual(await readFile(retained), bytes);
  const cli = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("../operaciones/respaldo.mjs", import.meta.url)),
      "custodiar",
      cipher,
      custody,
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: [dirname(openssl), process.env.PATH].filter(Boolean).join(delimiter),
      },
    },
  );
  assert.equal(cli.status, 0, cli.stderr);
  assert.deepEqual(JSON.parse(cli.stdout), { ...expected, status: "ya_presente" });

  const detached = join(dir, "montaje_ausente");
  const external = join(dir, "custodia_ficticia");
  await Promise.all([mkdir(detached), mkdir(external)]);
  const runner = fileURLToPath(new URL("../operaciones/custodia.mjs", import.meta.url));
  const prepare = spawnSync(process.execPath, [runner, "preparar", copies, detached], {
    encoding: "utf8",
  });
  assert.equal(prepare.status, 1, prepare.stderr);
  assert.match(prepare.stderr, /punto de montaje distinto/);
  const config = join(dir, "destino.json");
  await writeFile(config, JSON.stringify({ version: 1, directory: detached, identity: "a".repeat(64) }));
  const refused = spawnSync(process.execPath, [runner, "ejecutar", copies, config], {
    encoding: "utf8",
  });
  assert.equal(refused.status, 1, refused.stderr);
  assert.match(refused.stderr, /punto de montaje distinto/);
  assert.deepEqual(await readdir(detached), []);

  const moduleUrl = new URL("../operaciones/respaldo.mjs", import.meta.url).href;
  const relative = spawnSync(process.execPath, [
    "--input-type=module",
    "-e",
    `import { custodyInWorkingDirectory } from ${JSON.stringify(moduleUrl)};
     console.log(JSON.stringify(await custodyInWorkingDirectory(...process.argv.slice(1))));`,
    cipher,
    openssl,
  ], { cwd: external, encoding: "utf8" });
  assert.equal(relative.status, 0, relative.stderr);
  assert.deepEqual(JSON.parse(relative.stdout), { ...expected, status: "copiada" });
  assert.deepEqual(await readdir(external), [archive.name]);
  assert.deepEqual(await readFile(join(external, archive.name)), bytes);

  const conflicting = join(dir, "conflicto");
  await mkdir(conflicting);
  await writeFile(join(conflicting, archive.name), "otro contenido");
  await assert.rejects(
    custodyBackup(cipher, conflicting, openssl),
    /custodia_conflicto/,
  );
  assert.equal(
    await readFile(join(conflicting, archive.name), "utf8"),
    "otro contenido",
  );
  const invalid = join(dir, "entrada_invalida");
  await mkdir(invalid);
  const renamed = join(invalid, archive.name);
  await copyFile(source, renamed);
  await assert.rejects(
    custodyBackup(renamed, custody, openssl),
    /copia_no_cifrada/,
  );
  if (process.platform !== "win32") {
    const alias = join(dir, "enlace_archivo");
    await mkdir(alias);
    await symlink(cipher, join(alias, archive.name));
    await assert.rejects(
      custodyBackup(join(alias, archive.name), custody, openssl),
      /archivo_invalido/,
    );
  }
  const restored = join(dir, "ensayo");
  assert.deepEqual(
    await restoreBackup(join(external, archive.name), restored, cert, key, openssl),
    { version: archive.version },
  );
  await assert.rejects(restoreBackup(cipher, restored, cert, key, openssl));
  const recovered = openAccounts(join(restored, "cuentas.sqlite"));
  try {
    assert.deepEqual(
      await recovered.execute("session", { sessionToken: adult.sessionToken }),
      { subject: adult.subject },
    );
    recovered.revokeRestoredAccess();
    await assert.rejects(
      recovered.execute("session", { sessionToken: adult.sessionToken }),
    );
    assert.deepEqual(
      await owner.execute("session", { sessionToken: adult.sessionToken }),
      { subject: adult.subject },
    );
  } finally {
    recovered.close();
  }
  const damaged = join(dir, "corrupto.cms");
  bytes[bytes.length - 1] ^= 1;
  await writeFile(damaged, bytes);
  const unrecoverable = join(dir, "invalido");
  await assert.rejects(
    restoreBackup(damaged, unrecoverable, cert, key, openssl),
  );
  assert.equal(existsSync(unrecoverable), false);
  const unrelated = join(dir, "ajena.sqlite");
  const other = new DatabaseSync(unrelated);
  other.exec("CREATE TABLE no_es_leecontigo(i INTEGER)");
  other.close();
  await assert.rejects(
    createBackup(unrelated, copies, cert, openssl),
    /base_invalida/,
  );
  assert.deepEqual(await readdir(copies), [archive.name]);
});

test("seis escritores independientes conceden el mismo piloto una sola vez en transacciones concurrentes", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-concurrencia-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "ficticio.sqlite"),
    db = openAccounts(path);
  let workspaceId;
  try {
    const email = "simulacro@example.test";
    const adult = await db.execute("register", {
      email,
      password: "Clave sintética de concurrencia",
      adult: true,
      ...registrationPolicies,
      inviteCode: db.issue("invite", email),
    });
    ({ workspaceId } = await db.execute("workspace", {
      sessionToken: adult.sessionToken,
      operation: "create",
      input: { name: "Colegio ficticio", kind: "school" },
    }));
  } finally {
    db.close();
  }
  const source = new URL("../servidor-cuentas/store.mjs", import.meta.url).href;
  const script = `import {openAccounts} from ${JSON.stringify(source)};
    const db=openAccounts(process.argv[1]);
    try{const r=db.grantPilot({workspaceId:process.argv[2],reference:"ENSAYO-CONCURRENCIA",days:7,seats:25,operator:"ENSAYO"});console.log(r.startsAt);}
    finally{db.close()}`;
  const runs = await Promise.all(
    Array.from({ length: 6 }, () =>
      execute(
        process.execPath,
        ["--input-type=module", "-e", script, path, workspaceId],
        { timeout: 15000, windowsHide: true },
      ),
    ),
  );
  assert.equal(new Set(runs.map((r) => r.stdout.trim())).size, 1);
  const check = new DatabaseSync(path, { readOnly: true });
  try {
    assert.equal(
      check.prepare("SELECT COUNT(*) AS n FROM workspace_pilots").get()?.n,
      1,
    );
    assert.equal(
      check
        .prepare(
          "SELECT COUNT(*) AS n FROM workspace_events WHERE action='pilot_granted'",
        )
        .get()?.n,
      1,
    );
    assert.deepEqual(check.prepare("PRAGMA foreign_key_check").all(), []);
    assert.equal(
      check.prepare("PRAGMA integrity_check").get()?.integrity_check,
      "ok",
    );
  } finally {
    check.close();
  }
});

test("el monitor distingue la página provisional, un puente abierto y copias caducadas sin guardar credenciales", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-monitor-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const filename = join(dir, "leecontigo-20261203T120000000Z-110022330044.cms");
  await writeFile(filename, "fixture");
  const publishedCommit = "a".repeat(40);
  let unavailable = false;
  const calls: string[] = [];
  const request: typeof fetch = async (url, options) => {
    const target = String(url);
    calls.push(target);
    if (target.endsWith("/healthz")) return Response.json({ ready: true });
    if (target.endsWith("/v1/session"))
      return Response.json(
        { error: "unauthorized_service" },
        { status: unavailable ? 200 : 401 },
      );
    if (target.endsWith("/aprender"))
      return new Response('<input name="code">');
    if (target.endsWith("/api/version")) {
      assert.equal(target, "https://lee-contigo-ia-tau.vercel.app/api/version");
      return Response.json({ product: "LeeContigo", commit: publishedCommit });
    }
    assert.match(
      new Headers(options?.headers).get("cookie") ?? "",
      /leecontigo-adulto=[A-Za-z0-9_-]{43}$/,
    );
    return new Response(
      unavailable
        ? "No pudimos comprobar tu sesión"
        : '<form><input type="password"></form>',
    );
  };
  const ok = await inspectBeta(dir, { request, includePublic: true });
  assert.equal(ok.checks.sesionPrivada.ok, true);
  assert.equal(ok.checks.sesionVercel.ok, true);
  assert.equal(ok.checks.respaldo24h.ok, true);
  assert.equal(calls.length, 5);
  const expected = await inspectBeta(dir, {
    request,
    includePublic: true,
    expectedCommit: publishedCommit,
  });
  assert.equal(expected.checks.commitVercel.ok, true);
  const obsolete = await inspectBeta(dir, {
    request,
    includePublic: true,
    expectedCommit: "0".repeat(40),
  });
  assert.equal(obsolete.checks.sesionVercel.ok, true);
  assert.equal(obsolete.checks.commitVercel.ok, false);
  assert.equal(obsolete.ok, false);
  await assert.rejects(
    inspectBeta(dir, { request, expectedCommit: publishedCommit }),
    /verificación de Vercel/,
  );
  unavailable = true;
  const past = new Date(Date.now() - 26 * 3_600_000);
  await utimes(filename, past, past);
  const failure = await inspectBeta(dir, { request });
  assert.equal(failure.ok, false);
  assert.equal(failure.checks.respaldo24h.ok, false);
  assert.equal(failure.checks.puenteProtegido.ok, false);
  assert.equal(failure.checks.sesionPrivada.ok, false);
  assert.equal(JSON.stringify(failure).includes("leecontigo-adulto"), false);
});

test("la sonda HTTPS valida el acceso y compara la versión atendida con la local", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "lectura-monitor-https-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, "leecontigo-20261203T120000000Z-110022330044.cms"), "fixture");
  const hostedOrigin = "https://lectura.example.test:8443";
  const current = "a".repeat(40);
  let published = current;
  let available = true;
  const request: typeof fetch = async (url, options) => {
    const target = new URL(String(url));
    const publicRoute = target.origin === hostedOrigin;
    if (target.pathname === "/healthz") return Response.json({ ready: true });
    if (target.pathname === "/v1/session")
      return Response.json({ error: "unauthorized_service" }, { status: 401 });
    if (target.pathname === "/aprender") return new Response('<input name="code">');
    if (target.pathname === "/api/version")
      return Response.json({ product: "LeeContigo", commit: publicRoute ? published : current });
    assert.equal(target.pathname, "/cuenta");
    assert.equal(options?.redirect, "error");
    assert.match(
      new Headers(options?.headers).get("cookie") ?? "",
      /^__Host-leecontigo-adulto=[A-Za-z0-9_-]{43}$/,
    );
    return new Response(
      publicRoute && !available
        ? 'No pudimos comprobar tu sesión <input type="password">'
        : '<input type="password">',
    );
  };

  const healthy = await inspectBeta(dir, { request, hostedOrigin });
  assert.equal(healthy.checks.sesionPrivada.ok, true);
  assert.equal(healthy.checks.sesionHttps.ok, true);
  assert.equal(healthy.checks.commitHttps.ok, true);
  published = "b".repeat(40);
  available = false;
  const failure = await inspectBeta(dir, { request, hostedOrigin });
  assert.equal(failure.ok, false);
  assert.equal(failure.checks.sesionPrivada.ok, true);
  assert.equal(failure.checks.sesionHttps.ok, false);
  assert.equal(failure.checks.commitHttps.ok, false);
  await assert.rejects(inspectBeta(dir, { request, hostedOrigin: hostedOrigin + "/cuenta" }), /origen HTTPS/);
});
