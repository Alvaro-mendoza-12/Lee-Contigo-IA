import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { summarizeLedger } from "../scripts/cohortes-cobros.mjs";
const registry = createRequire(import.meta.url)("../docs/metricas-cohortes.js");
const latest = "2026-12";
const baseline = {
  cohorte: "2026-01",
  mes: "2026-01",
  plan: "family-month",
  canal: "referencia",
  cierre: "cerrado",
  ofertas: 10,
  altas: 2,
  vencen: 0,
  renuevan: 0,
  pagos: 2,
  cuentas_mes: 2,
  bruto: 40,
  devoluciones: 0,
  ingreso: 34,
  comision: 2,
  tecnologia: 1,
  contenido: 1,
  soporte: 2,
  captacion: 12,
};
const follow = {
  ...baseline,
  mes: "2026-02",
  ofertas: 0,
  altas: 0,
  vencen: 2,
  renuevan: 1,
  pagos: 1,
  bruto: 20,
  ingreso: 17,
  cuentas_mes: 1,
  captacion: 0,
};
test("la cohorte escolar anual vence en enero aunque la primera compra fuera en julio", () => {
  const first = { ...baseline, plan: "school-reader-year", mes: "2026-07", cohorte: "2026-07" };
  const renewal = { ...follow, plan: first.plan, cohorte: first.cohorte, mes: "2027-01" };
  assert.equal(registry.validate([first, renewal], "2027-02")[1].vencen, 2);
  assert.throws(() => registry.validate([first, { ...renewal, mes: "2026-12" }], "2027-02"));
});
test("Los indicadores vacíos distinguen falta de evidencia de una tasa cero", () => {
  const report = registry.summarize([]);
  assert.equal(report.altas, 0);
  for (const name of ["conversion", "retention", "cac", "payback", "margin"])
    assert.equal(report[name], null);
  assert.equal(
    registry.qualify([], "family-year", latest).status,
    "Pendiente de ventas",
  );
});
test("Las tasas ponderan denominadores y distinguen ingreso, caja, adquisición y costos de entrega", () => {
  const rows = registry.validate(
      [
        baseline,
        follow,
        { ...follow, mes: "2026-03", cierre: "abierto", ingreso: null },
      ],
      latest,
    ),
    r = registry.summarize(rows);
  assert.equal(r.conversion, 0.2);
  assert.equal(r.retention, 0.5);
  assert.equal(r.cac, 6);
  assert.equal(r.gross, 39);
  assert.equal(r.ingreso, 51);
  assert.equal(r.bruto, 60);
  assert.equal(r.open, 1);
  assert.equal(r.payback, 6 / 13);
});
test("Una demo y un cierre comercial del mismo mes conviven sin inflar ventas", () => {
  const demo = {
    cohorte: "2026-01",
    mes: "2026-01",
    plan: "family-month",
    canal: "referencia",
    cierre: "demo",
    demos: 7,
    cortesias: 4,
    sesiones_demo: 11,
    gasto_demo: 20,
  };
  const r = registry.summarize(registry.validate([demo, baseline], latest));
  assert.equal(r.demos, 7);
  assert.equal(r.cortesias, 4);
  assert.equal(r.gasto_demo, 20);
  assert.equal(r.altas, 2);
  assert.equal(r.cac, 6);
  assert.equal(r.gross, 28);
  assert.throws(() => registry.validate([{ ...demo, bruto: 19.9 }], latest));
  assert.throws(() =>
    registry.validate([{ ...baseline, cortesias: 2 }], latest),
  );
});
test("Las importaciones conservan filas previas y validan todo antes de aplicarse", () => {
  const first = registry.validate([baseline], latest);
  const added = registry.fromCsv(registry.toCsv([follow]), latest, first);
  assert.equal(added.length, 2);
  const same = registry.fromCsv(registry.toCsv(added), latest, added);
  assert.deepEqual(same, added);
  assert.throws(() =>
    registry.fromCsv(registry.toCsv([follow, follow]), latest, first),
  );
  assert.throws(() =>
    registry.fromCsv(
      registry.toCsv([{ ...follow, mes: "2027-01" }]),
      latest,
      first,
    ),
  );
  assert.equal(first.length, 1);
  assert.throws(() => registry.fromCsv("mes,email\n2026-01,x", latest));
  assert.deepEqual(registry.fromCsv(registry.toCsv([]), latest), []);
});
test("Un cierre requiere costos medidos, adquisiciones compatibles y renovaciones maduras", () => {
  assert.throws(() => registry.validate([{ ...baseline, altas: 3 }], latest));
  assert.throws(() =>
    registry.validate([{ ...baseline, tecnologia: null }], latest),
  );
  assert.throws(() =>
    registry.validate([baseline, { ...follow, renuevan: 3 }], latest),
  );
  assert.throws(() =>
    registry.validate([baseline, { ...follow, vencen: 3 }], latest),
  );
  assert.throws(() =>
    registry.validate(
      [
        { ...baseline, plan: "family-year" },
        { ...follow, plan: "family-year" },
      ],
      latest,
    ),
  );
  assert.throws(() => registry.validate([{ ...baseline, ofertas: 0 }], latest));
  assert.throws(() =>
    registry.validate([{ ...baseline, canal: "=F()" }], latest),
  );
});
test("La evidencia de dos cohortes, tres vencimientos y margen admite revisión y detecta faltantes", () => {
  // Two schools of 25 readers on the monthly offer: 2 × 25 × S/ 4,90.
  const plan = "school-reader-month",
    start = {
      ...baseline,
      plan,
      altas: 2,
      ofertas: 3,
      bruto: 245,
      ingreso: 208,
      cuentas_mes: 2,
      captacion: 35,
    };
  const renewal = {
    ...start,
    ofertas: 0,
    altas: 0,
    vencen: 2,
    renuevan: 2,
    captacion: 0,
  };
  const rows = [
    start,
    { ...renewal, mes: "2026-02" },
    { ...renewal, mes: "2026-03" },
    { ...renewal, mes: "2026-04" },
    { ...start, cohorte: "2026-02", mes: "2026-02" },
    { ...renewal, cohorte: "2026-02", mes: "2026-03" },
  ];
  const checked = registry.validate(rows, latest);
  assert.match(
    registry.qualify(checked, plan, "2026-05").status,
    /Revisar inversión/,
  );
  assert.match(
    registry.qualify(
      checked.filter((r: { mes: string }) => r.mes !== "2026-03"),
      plan,
      latest,
    ).status,
    /pendientes/,
  );
  assert.match(registry.qualify(checked, plan, "2026-02").status, /muestra/);
  assert.match(registry.qualify(checked, plan, latest).status, /Actualizar/);
});
test("El control local elimina referencias privadas y agrupa los céntimos por mes de Lima", () => {
  const record = {
    orderId: "orden-a",
    type: "cycle",
    planId: "family-month",
    paidAt: Date.UTC(2026, 1, 1, 3),
    amountMinor: 1990,
    currency: "PEN",
    operator: "datos privados",
    reference: "privada",
  };
  const csv = summarizeLedger([
    record,
    { ...record, orderId: "orden-b", amountMinor: 2010 },
  ]);
  assert.equal(
    csv,
    "mes,plan,pagos,bruto_centimos\n2026-01,family-month,2,4000\n",
  );
  assert.throws(() => summarizeLedger([record, record]));
  assert.throws(() => summarizeLedger([{ ...record, currency: "USD" }]));
  // Per-reader school orders and historical blocks of 25 are both summarised.
  assert.equal(
    summarizeLedger([
      { ...record, planId: "school-reader-year", amountMinor: 378000 },
      { ...record, orderId: "orden-b", planId: "school-month", amountMinor: 12000 },
    ]),
    "mes,plan,pagos,bruto_centimos\n2026-01,school-month,1,12000\n2026-01,school-reader-year,1,378000\n",
  );
  assert.ok(!csv.includes("privad"));
  const ctrl = registry.controlCsv(csv, latest);
  assert.deepEqual(
    registry.cashDifferences(registry.validate([baseline], latest), ctrl),
    [{ key: "2026-01|family-month", pagos: 0, bruto: 0 }],
  );
  assert.equal(registry.cashDifferences([], ctrl)[0].bruto, -40);
  assert.throws(() => registry.controlCsv(csv + csv.split("\n")[1], latest));
});
