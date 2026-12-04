import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, type TestContext } from "node:test";
import {
  parentConsentVersion,
  schoolConsentVersion,
} from "../servidor-cuentas/parent-consent-policy.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";
import { openAccounts } from "../servidor-cuentas/store.mjs";

const localPassword = "Contraseña inventada para el ensayo";
const day = 24 * 60 * 60_000;

async function fixture(
  t: TestContext,
  realReadersEnabled: boolean,
  schoolReadersEnabled = false,
) {
  const folder = await mkdtemp(path.join(tmpdir(), "lee-consentimiento-"));
  const file = path.join(folder, "ensayo.sqlite");
  let timestamp = Date.UTC(2026, 11, 4, 12);
  const service = openAccounts(file, () => timestamp, null, {
    realReadersEnabled,
    schoolReadersEnabled,
  });
  t.after(async () => {
    service.close();
    await rm(folder, { recursive: true, force: true });
  });

  const workspace = (sessionToken: string, operation: string, input = {}) =>
    service.execute("workspace", { sessionToken, operation, input });
  const adult = (
    sessionToken: string,
    workspaceId: string,
    operation: string,
    input = {},
  ) =>
    service.execute("learning", {
      sessionToken,
      operation,
      input: { workspaceId, ...input },
    });
  const learner = (studentToken: string, operation: string) =>
    service.execute("learning", { studentToken, operation, input: {} });
  const confirm = (sessionToken: string, email: string) =>
    workspace(sessionToken, "confirm-mailbox", {
      code: service.issueMailboxProof(email),
    });
  async function account(
    name: string,
    kind: "family" | "school" | "personal" = "family",
    confirmed = true,
  ) {
    const email = `${name}@example.invalid`;
    const { sessionToken } = await service.execute("register", {
      email,
      password: localPassword,
      adult: true,
      ...registrationPolicies,
      kind,
      ...(kind !== "personal" && { workspaceName: "Espacio ficticio " + name }),
      ...(kind === "school" && { institutionType: "school" }),
    });
    if (confirmed) await confirm(sessionToken, email);
    const { workspaces } = await workspace(sessionToken, "destinations");
    return { email, sessionToken, workspaceId: workspaces[0].id as string };
  }
  const login = async (email: string) =>
    (await service.execute("login", { email, password: localPassword }))
      .sessionToken;

  return {
    service,
    file,
    workspace,
    adult,
    learner,
    account,
    confirm,
    login,
    advance: (ms: number) => (timestamp += ms),
  };
}

function reader(code: string, alias = "Colibrí de prueba") {
  return {
    alias,
    level: "inicial",
    consentCode: code,
    consentVersion: parentConsentVersion,
    parentConsent: true,
  };
}

test("sin habilitar el piloto real la consola y el aula conservan solo la prueba ficticia", async (t) => {
  const f = await fixture(t, false);
  const parent = await f.account("familia");
  const operator = await f.account("operacion");
  f.service.setOperator(operator.email, true, "QA");
  assert.throws(
    () =>
      f.service.issueParentConsent({
        workspaceId: parent.workspaceId,
        parentEmail: parent.email,
        operatorEmail: operator.email,
        evidenceRef: randomUUID(),
      }),
    /parent_consent_unavailable/,
  );
  const call = (operation: string, input = {}) =>
    f.adult(parent.sessionToken, parent.workspaceId, operation, input);
  assert.equal((await call("dashboard")).realReadersEnabled, false);
  await assert.rejects(
    call("profile", reader("A".repeat(43))),
    /parent_consent_unavailable/,
  );
  assert.ok(
    (
      await call("profile", {
        alias: "Colibrí ficticio",
        level: "inicial",
        synthetic: true,
      })
    ).id,
  );
});

test("el colegio habilitado recibe autorización directa del tutor, aísla al docente y respeta la retirada", async (t) => {
  const f = await fixture(t, false, true);
  const school = await f.account("colegio", "school");
  const outsider = await f.account("otro", "school");
  const reviewer = await f.account("operador");
  const guardian = await f.account("tutor");
  const teacher = await f.account("docente");
  f.service.setOperator(reviewer.email, true, "QA");
  const schoolOp = (operation: string, input = {}) =>
    f.adult(school.sessionToken, school.workspaceId, operation, input);
  const guardianOp = (operation: string, input = {}) =>
    f.adult(guardian.sessionToken, school.workspaceId, operation, input);
  const teacherOp = (operation: string, input = {}) =>
    f.adult(teacher.sessionToken, school.workspaceId, operation, input);
  const admin = (operation: string, input: object) =>
    f.service.manageSchoolConsent(operation, {
      workspaceId: school.workspaceId,
      operatorEmail: reviewer.email,
      ...input,
    });
  const invite = await f.workspace(school.sessionToken, "invite", {
    workspaceId: school.workspaceId,
    email: teacher.email,
    role: "teacher",
  });
  await f.workspace(teacher.sessionToken, "accept", { code: invite.code });
  const { subject: teacherId } = await f.service.execute("session", {
    sessionToken: teacher.sessionToken,
  });
  const { id: groupId } = await schoolOp("group", {
    name: "Grupo Nube",
    course: "Lectura",
    responsible: teacherId,
  });
  const otherGroup = await f.adult(
    outsider.sessionToken,
    outsider.workspaceId,
    "group",
    { name: "Otro grupo", course: "Lectura" },
  );
  const issue = (extra = {}) =>
    admin("issue", {
      parentEmail: guardian.email,
      groupId,
      evidenceRef: randomUUID(),
      ...extra,
    });
  assert.throws(() => issue(), /school_consent_unavailable/);
  const approval = { directorEmail: school.email, agreementRef: randomUUID() };
  assert.throws(
    () => admin("approve", { ...approval, operatorEmail: teacher.email }),
    /forbidden/,
  );
  assert.deepEqual(admin("approve", approval), { ok: true });
  assert.throws(() => issue({ groupId: otherGroup.id }), /invalid_input/);
  assert.throws(
    () => issue({ parentEmail: teacher.email }),
    /school_consent_unavailable/,
  );
  const code = issue();
  await assert.rejects(
    teacherOp("preview-school-consent", { code }),
    /invalid_consent_code/,
  );
  const review = await guardianOp("preview-school-consent", { code });
  assert.deepEqual(review, {
    schoolName: "Espacio ficticio colegio",
    groupName: "Grupo Nube",
  });
  const form = {
    ...review,
    code,
    alias: "Nube",
    level: "inicial",
    accepted: true,
    version: schoolConsentVersion,
  };
  await assert.rejects(
    guardianOp("accept-school-consent", { ...form, accepted: false }),
    /parent_consent_required/,
  );
  await assert.rejects(
    guardianOp("accept-school-consent", { ...form, groupName: "Otro" }),
    /invalid_consent_code/,
  );
  const { id: profileId } = await guardianOp("accept-school-consent", form);
  await assert.rejects(
    guardianOp("accept-school-consent", form),
    /invalid_consent_code/,
  );
  assert.equal((await schoolOp("dashboard")).schoolReadersEnabled, true);
  assert.equal(
    (await schoolOp("dashboard")).profiles[0].schoolConsent.version,
    schoolConsentVersion,
  );
  const teaching = (await teacherOp("dashboard")).profiles[0];
  assert.equal(teaching.schoolReader, true);
  assert.equal(teaching.schoolConsent, undefined);
  assert.equal(teaching.schoolParent, undefined);
  await assert.rejects(teacherOp("archive", { profileId }), /forbidden/);
  await assert.rejects(guardianOp("dashboard"), /forbidden/);
  await assert.rejects(
    teacherOp("export-school-consent", { profileId }),
    /not_found/,
  );
  const { code: entry } = await teacherOp("entry", { profileId });
  const { studentToken } = await f.learner(entry, "enter");
  await f.learner(studentToken, "student-work");
  await assert.rejects(
    guardianOp("withdraw-school-consent", { profileId, confirm: false }),
    /invalid_input/,
  );
  await guardianOp("withdraw-school-consent", { profileId, confirm: true });
  await assert.rejects(
    f.learner(studentToken, "student-work"),
    /invalid_credentials/,
  );
  await assert.rejects(
    schoolOp("restore", { profileId }),
    /processing_blocked/,
  );
  assert.deepEqual((await teacherOp("dashboard")).profiles, []);
  const exported = await guardianOp("export-school-consent", { profileId });
  assert.equal(exported.profile.alias, "Nube");
  assert.equal(typeof exported.profile.parentConsent.revokedAt, "number");
  assert.equal(exported.profile.evidence_ref, undefined);
  const next = issue();
  admin("suspend", {});
  assert.equal((await schoolOp("dashboard")).schoolReadersEnabled, false);
  await assert.rejects(
    guardianOp("preview-school-consent", { code: next }),
    /invalid_consent_code/,
  );
  admin("approve", { ...approval, agreementRef: randomUUID() });
  await assert.rejects(
    schoolOp("restore", { profileId }),
    /processing_blocked/,
  );
  f.service.revokeRestoredAccess();
  const session = await f.login(school.email);
  assert.equal(
    (await f.adult(session, school.workspaceId, "dashboard"))
      .schoolReadersEnabled,
    false,
  );
});

test("el código usa una constancia privada del operador y solo lo canjea la cuenta y espacio acreditados", async (t) => {
  const f = await fixture(t, true);
  const parent = await f.account("familia", "family", false);
  const operator = await f.account("operacion", "family", false);
  const other = await f.account("otra");
  const school = await f.account("colegio", "school");
  const evidenceRef = randomUUID();
  const issue = (
    {
      workspaceId,
      email,
    }: Pick<typeof parent, "workspaceId" | "email"> = parent,
    extra = {},
  ) =>
    f.service.issueParentConsent({
      workspaceId,
      parentEmail: email,
      operatorEmail: operator.email,
      evidenceRef,
      ...extra,
    });

  assert.throws(() => issue(), /forbidden/);
  await f.confirm(operator.sessionToken, operator.email);
  assert.throws(() => issue(), /forbidden/);
  f.service.setOperator(operator.email, true, "QA");
  assert.throws(() => issue(), /parent_consent_unavailable/);
  await f.confirm(parent.sessionToken, parent.email);
  assert.throws(() => issue(school), /parent_consent_unavailable/);
  assert.throws(
    () => issue(parent, { evidenceRef: parent.email }),
    /invalid_input/,
  );
  await assert.rejects(
    f.workspace(parent.sessionToken, "issue-parent-consent", { evidenceRef }),
    /invalid_input/,
  );

  const code = issue();
  assert.match(code, /^[A-Za-z0-9_-]{43}$/);
  assert.throws(() => issue(), /consent_review_exists/);
  const original = reader(code);
  const invite = await f.workspace(parent.sessionToken, "invite", {
    workspaceId: parent.workspaceId,
    email: other.email,
    role: "guardian",
  });
  await f.workspace(other.sessionToken, "accept", { code: invite.code });
  await assert.rejects(
    f.adult(other.sessionToken, parent.workspaceId, "profile", original),
    /parent_consent_unavailable/,
  );
  assert.throws(
    () => issue({ workspaceId: parent.workspaceId, email: other.email }),
    /parent_consent_unavailable/,
  );
  await assert.rejects(
    f.adult(other.sessionToken, other.workspaceId, "profile", original),
    /invalid_consent_code/,
  );
  await assert.rejects(
    f.adult(school.sessionToken, school.workspaceId, "profile", original),
    /parent_consent_unavailable/,
  );

  const alternate = await f.workspace(parent.sessionToken, "create", {
    name: "Otro hogar de prueba",
    kind: "family",
  });
  f.service.grantPilot({
    workspaceId: alternate.workspaceId,
    seats: 3,
    days: 10,
    reference: "QA-CONSENTIMIENTO",
    operator: "QA",
  });
  await assert.rejects(
    f.adult(parent.sessionToken, alternate.workspaceId, "profile", original),
    /invalid_consent_code/,
  );
  const call = (operation: string, input = {}) =>
    f.adult(parent.sessionToken, parent.workspaceId, operation, input);
  for (const changes of [
    { parentConsent: false },
    { consentVersion: "anterior" },
  ])
    await assert.rejects(
      call("profile", { ...original, ...changes }),
      /parent_consent_required/,
    );
  await assert.rejects(
    call("profile", { ...original, synthetic: true }),
    /invalid_input/,
  );
  assert.equal((await call("dashboard")).profiles.length, 0);

  const { id: profileId } = await call("profile", original);
  await call("archive", { profileId });
  await assert.rejects(
    call("profile", { ...original, alias: "Golondrina de prueba" }),
    /invalid_consent_code/,
  );
  await call("restore", { profileId });
  await assert.rejects(
    f.adult(other.sessionToken, parent.workspaceId, "export-profile", {
      profileId,
    }),
    /forbidden/,
  );
  assert.equal(
    (await f.adult(other.sessionToken, parent.workspaceId, "dashboard"))
      .profiles.length,
    0,
  );
  const report = await call("export-profile", { profileId });
  assert.equal(report.profile.parentConsent.version, parentConsentVersion);
  assert.equal(report.profile.parentConsent.revokedAt, null);
  for (const privateValue of [evidenceRef, code, operator.email])
    assert.equal(JSON.stringify(report).includes(privateValue), false);
  const { code: entry } = await call("entry", { profileId });
  const { studentToken } = await f.learner(entry, "enter");
  await assert.rejects(f.learner(entry, "enter"), /invalid_credentials/);
  assert.equal(
    (await f.learner(studentToken, "student-work")).alias,
    original.alias,
  );
  assert.throws(
    () => f.service.transferOwner(parent.workspaceId, other.email, "QA"),
    /processing_blocked/,
  );

  await assert.rejects(
    call("revoke-parent-consent", { profileId, confirm: false }),
    /forbidden/,
  );
  assert.equal(
    (await f.learner(studentToken, "student-work")).alias,
    original.alias,
  );
  await call("revoke-parent-consent", { profileId, confirm: true });
  await assert.rejects(
    f.learner(studentToken, "student-work"),
    /invalid_credentials/,
  );
  for (const operation of [
    "entry",
    "restore",
    "confirm-synthetic",
    "report",
    "weekly-report",
    "path-report",
  ])
    await assert.rejects(
      call(operation, {
        profileId,
        ...(operation === "confirm-synthetic" && { synthetic: true }),
      }),
      /processing_blocked/,
    );
  const archive = (await call("export-profile", { profileId })).profile;
  assert.equal(archive.archived, true);
  assert.equal(typeof archive.parentConsent.revokedAt, "number");
  await call("delete-profile", { profileId, confirm: true });
  await assert.rejects(call("export-profile", { profileId }), /not_found/);
});

test("la caducidad, la corrección del buzón y una copia restaurada cierran accesos sin abrir un perfil real", async (t) => {
  const f = await fixture(t, true);
  const owner = await f.account("personal", "personal");
  const operator = await f.account("operacion");
  f.service.setOperator(operator.email, true, "QA");
  const issue = (email = owner.email) =>
    f.service.issueParentConsent({
      workspaceId: owner.workspaceId,
      parentEmail: email,
      operatorEmail: operator.email,
      evidenceRef: randomUUID(),
    });
  let session = owner.sessionToken;
  const call = (operation: string, input = {}) =>
    f.adult(session, owner.workspaceId, operation, input);
  const olderNotice = issue();
  const previousNotice = new DatabaseSync(f.file);
  try {
    previousNotice
      .prepare("UPDATE parent_consent_codes SET version=?")
      .run("consentimiento-anterior");
  } finally {
    previousNotice.close();
  }
  await assert.rejects(
    call("profile", reader(olderNotice)),
    /invalid_consent_code/,
  );
  const paused = issue();
  f.service.setSuspension(owner.workspaceId, true, "QA");
  f.service.setSuspension(owner.workspaceId, false, "QA");
  await assert.rejects(call("profile", reader(paused)), /invalid_consent_code/);
  const withdrawn = issue();
  f.service.setOperator(operator.email, false, "QA");
  f.service.setOperator(operator.email, true, "QA");
  await assert.rejects(
    call("profile", reader(withdrawn)),
    /invalid_consent_code/,
  );
  const expiredCode = issue();
  f.advance(7 * day);
  session = await f.login(owner.email);
  await assert.rejects(
    call("profile", reader(expiredCode)),
    /invalid_consent_code/,
  );
  const { id: profileId } = await call("profile", reader(issue()));
  const { code: entry } = await call("entry", { profileId });
  const { studentToken } = await f.learner(entry, "enter");
  const pending = issue();
  const corrected = "nuevo-adulto@example.invalid";
  f.service.correctEmail(owner.email, corrected);
  await assert.rejects(
    f.learner(studentToken, "student-work"),
    /invalid_credentials/,
  );
  session = await f.login(corrected);
  await assert.rejects(call("entry", { profileId }), /processing_blocked/);
  await f.confirm(session, corrected);
  await call("archive", { profileId });
  await assert.rejects(
    call("profile", reader(pending)),
    /invalid_consent_code/,
  );
  await call("restore", { profileId });

  const { code: freshEntry } = await call("entry", { profileId });
  f.service.revokeRestoredAccess();
  await assert.rejects(f.learner(freshEntry, "enter"), /invalid_credentials/);
  await assert.rejects(call("dashboard"), { status: 401 });
  session = await f.login(corrected);
  await assert.rejects(call("restore", { profileId }), /processing_blocked/);
  assert.equal(
    (await call("export-profile", { profileId })).profile.archived,
    true,
  );
  f.service.erase(corrected);
  const db = new DatabaseSync(f.file, { readOnly: true });
  try {
    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM parent_consents").get()?.count,
      0,
    );
    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM parent_consent_codes").get()
        ?.count,
      0,
    );
    assert.equal(
      db
        .prepare("SELECT COUNT(*) AS count FROM learning_profiles WHERE id=?")
        .get(profileId)?.count,
      0,
    );
  } finally {
    db.close();
  }
});
