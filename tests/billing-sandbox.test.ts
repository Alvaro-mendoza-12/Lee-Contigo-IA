import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { simulateBilling } from "../servidor-cuentas/billing-sandbox.mjs";

const at = "2028-01-31T12:00:00.000Z";
const order = "TEST-ORD-1";
const client = "TEST-FAMILIA-1";
const quote = {
  at,
  op: "quote",
  client,
  order,
  plan: "family-month",
  quantity: 1,
};
const confirm = {
  at,
  op: "confirm",
  order,
  currency: "PEN",
  amountMinor: 1990,
  ref: "TEST-ABONO-1",
};
const receipt = { at, op: "receipt", order, ref: "TEST-CONSTANCIA-1" };
const refund = {
  at,
  op: "refund",
  order,
  ref: "TEST-DEV-1",
  currency: "PEN",
  amountMinor: 500,
};

test("un rechazo de pago es idempotente y mantiene los beneficios cerrados hasta una confirmación", () => {
  const rejected = { ...confirm, op: "decline", ref: "TEST-RECHAZO-1" };
  const pending = simulateBilling([quote, rejected, rejected]).orders[0];
  assert.equal(pending.status, "pending");
  assert.equal(pending.paymentFailures, 1);
  assert.equal(pending.paymentStatus, "declined");
  assert.equal(pending.subscriptionStatus, "awaiting_payment");
  assert.equal(pending.activeSeats, 0);
  assert.throws(
    () => simulateBilling([quote, rejected, { ...confirm, ref: rejected.ref }]),
    /referencia_conflictiva/,
  );
  const paid = simulateBilling([quote, rejected, confirm, rejected]).orders[0];
  assert.equal(paid.paymentStatus, "paid");
  assert.equal(paid.subscriptionStatus, "active");
  assert.equal(paid.activeSeats, 3);
});

test("el laboratorio cotiza según catálogo, concilia exactamente una vez y emite una constancia no fiscal", () => {
  const r = simulateBilling([quote, quote, confirm, receipt, confirm, receipt]);
  assert.equal(r.mode, "sandbox");
  assert.equal(r.fiscal, false);
  assert.equal(r.registersSales, false);
  assert.equal(r.orders.length, 1);
  const original = r.orders[0];
  assert.equal(original.activeSeats, 3);
  assert.equal(original.amountMinor, 1990);
  assert.deepEqual(original.receipt, {
    ref: receipt.ref,
    fiscal: false,
    at: Date.parse(at),
  });
  for (const changed of [{ amountMinor: 1989 }, { currency: "USD" }])
    assert.throws(
      () => simulateBilling([quote, { ...confirm, ...changed }]),
      /importe_o_moneda_distintos/,
    );
  assert.throws(
    () => simulateBilling([quote, confirm, { ...receipt, ref: confirm.ref }]),
    /referencia_conflictiva/,
  );
  assert.throws(
    () =>
      simulateBilling([
        quote,
        confirm,
        receipt,
        { ...receipt, ref: "TEST-OTRA" },
      ]),
    /constancia_no_disponible/,
  );
  assert.throws(
    () => simulateBilling([quote, { ...quote, quantity: 2 }]),
    /cantidad_invalida/,
  );
  assert.throws(
    () => simulateBilling([quote, { ...quote, plan: "family-year" }]),
    /pedido_conflictivo/,
  );
  assert.throws(
    () => simulateBilling([quote, { ...quote, order: "TEST-OTRA" }]),
    /presupuesto_pendiente/,
  );
  assert.throws(
    () => simulateBilling([{ ...quote, quantity: 1.5 }]),
    /cantidad_invalida/,
  );
  assert.throws(
    () => simulateBilling([{ ...quote, client: "contacto@example.test" }]),
    /id_sintetico/,
  );
  assert.throws(
    () => simulateBilling([{ ...quote, card: "TEST" }]),
    /campo_invalido/,
  );
});

test("una compra escolar de prueba activa sus plazas y deja cero ingresos registrados", () => {
  // 84 readers (1.º a 3.º, three classrooms of 28) on the school-year offer.
  const schoolQuote = {
    ...quote,
    client: "TEST-COLEGIO-1",
    plan: "school-reader-year",
    quantity: 84,
  };
  const schoolConfirm = { ...confirm, amountMinor: 378000 };
  const pending = simulateBilling([schoolQuote]).orders[0];
  assert.equal(pending.activeSeats, 0);
  assert.equal(pending.seats, 84);
  assert.equal(pending.amountMinor, 84 * 4500);
  assert.throws(
    () => simulateBilling([schoolQuote, confirm]),
    /importe_o_moneda_distintos/,
  );

  const steps = [schoolQuote, schoolConfirm, receipt, schoolConfirm, receipt];
  const result = simulateBilling(steps);
  assert.equal(result.mode, "sandbox");
  assert.equal(result.registersSales, false);
  assert.equal(result.orders.length, 1);
  const scheduled = result.orders[0];
  assert.equal(scheduled.subscriptionStatus, "scheduled");
  assert.equal(scheduled.activeSeats, 0);
  assert.equal(new Date(scheduled.startsAt).toISOString(), "2028-03-01T05:00:00.000Z");
  const activated = simulateBilling([
    ...steps,
    { op: "inspect", order, at: "2028-03-01T05:00:00.000Z" },
  ]).orders[0];
  assert.equal(activated.amountMinor, 378000);
  assert.equal(activated.activeSeats, 84);
  assert.equal(activated.receipt?.fiscal, false);
  assert.equal(
    new Date(activated.endsAt).toISOString(),
    "2029-01-01T05:00:00.000Z",
  );

  const expired = simulateBilling([
    ...steps,
    { op: "inspect", order, at: new Date(activated.endsAt).toISOString() },
  ]).orders[0];
  assert.equal(expired.activeSeats, 0);

  const renewalOrder = "TEST-COLEGIO-NEXT";
  const renewAt = "2028-12-15T12:00:00.000Z";
  const renewal = [
    ...steps,
    { ...schoolQuote, at: renewAt, order: renewalOrder, previous: order, quantity: 101 },
    { ...schoolConfirm, at: renewAt, order: renewalOrder, ref: "TEST-NUEVO-PAGO", amountMinor: 454000 },
  ];
  const december = simulateBilling(renewal).orders;
  assert.deepEqual(december.map(({ activeSeats }) => activeSeats), [84, 0]);
  assert.equal(new Date(december[1].startsAt).toISOString(), "2029-03-01T05:00:00.000Z");
  const march = simulateBilling([
    ...renewal,
    { op: "inspect", order: renewalOrder, at: "2029-03-01T05:00:00.000Z" },
  ]).orders;
  assert.deepEqual(march.map(({ activeSeats }) => activeSeats), [0, 101]);
});

test("el laboratorio cotiza los colegios por lector, con mínimo de 25 y tramos anuales", () => {
  const school = (plan: string, quantity: number) =>
    simulateBilling([
      { ...quote, client: "TEST-COLEGIO-2", plan, quantity },
    ]).orders[0];
  // Below the minimum a school is billed 25 seats.
  const small = school("school-reader-month", 12);
  assert.equal(small.seats, 25);
  assert.equal(small.amountMinor, 25 * 490);
  assert.equal(small.period, "monthly");
  assert.equal(school("school-reader-month", 84).amountMinor, 84 * 490);
  assert.equal(school("school-reader-year", 25).amountMinor, 25 * 4500);
  // Graduated tiers: 100 × S/ 45 + 50 × S/ 40.
  assert.equal(school("school-reader-year", 150).amountMinor, 650000);
  assert.equal(
    school("school-reader-year", 400).amountMinor,
    100 * 4500 + 200 * 4000 + 100 * 3500,
  );
  for (const quantity of [0, 2501, 1.5])
    assert.throws(
      () => school("school-reader-year", quantity),
      /plan_o_cantidad_invalida/,
    );
  // The former block offer is no longer in the catalogue.
  assert.throws(() => school("school-month", 1), /plan_o_cantidad_invalida/);
});

test("cancelar un pedido y dejarlo expirar impiden confirmación; el vencimiento de una licencia termina sus plazas", () => {
  const cancel = { at, op: "cancel", order };
  assert.equal(
    simulateBilling([quote, cancel, cancel]).orders[0].status,
    "cancelled",
  );
  assert.throws(
    () => simulateBilling([quote, cancel, confirm]),
    /solo_presupuesto_pendiente/,
  );
  const deadline = "2028-02-03T12:00:00.000Z";
  assert.equal(
    simulateBilling([quote, { op: "inspect", order, at: deadline }]).orders[0]
      .status,
    "expired",
  );
  assert.throws(
    () => simulateBilling([quote, { ...confirm, at: deadline }]),
    /solo_presupuesto_pendiente/,
  );
  assert.throws(
    () => simulateBilling([quote, confirm, cancel]),
    /solo_presupuesto_pendiente/,
  );
  const atEnd = simulateBilling([
    quote,
    confirm,
    { op: "inspect", order, at: "2028-02-29T12:00:00.000Z" },
  ]);
  assert.equal(atEnd.orders[0].activeSeats, 0);
  assert.equal(atEnd.orders[0].status, "confirmed");
  assert.equal(atEnd.orders[0].paymentStatus, "paid");
  assert.equal(atEnd.orders[0].subscriptionStatus, "expired");
});

test("la renovación explícita conserva el día de aniversario y respeta clientes, periodos y tipo de plan", () => {
  const next = { ...quote, order: "TEST-ORD-2", previous: order };
  const paid = { ...confirm, ref: "TEST-ABONO-2", order: next.order };
  const joined = simulateBilling([quote, confirm, next, paid]);
  assert.equal(joined.orders[1].startsAt, joined.orders[0].endsAt);
  assert.equal(
    new Date(joined.orders[1].endsAt).toISOString(),
    "2028-03-31T12:00:00.000Z",
  );
  assert.equal(joined.orders[1].activeSeats, 0);
  assert.equal(joined.orders[1].subscriptionStatus, "scheduled");
  assert.throws(
    () => simulateBilling([quote, confirm, { ...next, previous: undefined }]),
    /renovacion_invalida/,
  );
  assert.throws(
    () => simulateBilling([quote, confirm, { ...next, client: "TEST-AJENO" }]),
    /renovacion_invalida/,
  );
  assert.throws(
    () =>
      simulateBilling([
        quote,
        confirm,
        { ...next, plan: "school-reader-month", quantity: 25 },
      ]),
    /segmento_distinto/,
  );
  assert.throws(
    () =>
      simulateBilling([
        quote,
        confirm,
        next,
        paid,
        { ...next, previous: next.order, order: "TEST-3" },
      ]),
    /periodo_futuro_existente/,
  );
  const year = simulateBilling([
    { ...quote, plan: "family-year" },
    { ...confirm, amountMinor: 19900 },
  ]);
  assert.equal(
    new Date(year.orders[0].endsAt).toISOString(),
    "2029-01-31T12:00:00.000Z",
  );
});

test("una devolución parcial conserva plazas y la total las corta; reintentos nunca duplican importes", () => {
  const partial = simulateBilling([quote, confirm, refund, refund]).orders[0];
  assert.equal(partial.status, "partially_refunded");
  assert.equal(partial.activeSeats, 3);
  assert.equal(partial.refunds.length, 1);
  const full = simulateBilling([
    quote,
    confirm,
    refund,
    { ...refund, ref: "TEST-DEV-2", amountMinor: 1490 },
  ]).orders[0];
  assert.equal(full.status, "refunded");
  assert.equal(full.activeSeats, 0);
  assert.equal(full.refundedMinor, 1990);
  assert.throws(() => simulateBilling([quote, refund]), /devolucion_invalida/);
  assert.throws(
    () =>
      simulateBilling([
        quote,
        confirm,
        refund,
        { ...refund, amountMinor: 200 },
      ]),
    /referencia_conflictiva/,
  );
  for (const amountMinor of [0, -1, 1.5, 1491])
    assert.throws(
      () =>
        simulateBilling([
          quote,
          confirm,
          refund,
          { ...refund, amountMinor, ref: "TEST-DEV-3" },
        ]),
      /devolucion_invalida/,
    );
  assert.throws(
    () => simulateBilling([quote, confirm, { ...refund, currency: "USD" }]),
    /devolucion_invalida/,
  );
});

test("la CLI funciona sin comercio ni base persistente, no imprime partidas parciales cuando rechaza un lote", () => {
  const run = (steps: unknown) =>
    spawnSync(process.execPath, ["servidor-cuentas/billing-sandbox.mjs"], {
      input: JSON.stringify(steps),
      encoding: "utf8",
      env: { ...process.env, LEECONTIGO_IDENTITY_DB: "ruta/inexistente" },
    });
  const result = run([quote, confirm, receipt]);
  assert.equal(result.status, 0);
  assert.deepEqual(
    JSON.parse(result.stdout),
    simulateBilling([quote, confirm, receipt]),
  );
  const rejected = run([quote, { ...confirm, amountMinor: 10 }]);
  assert.equal(rejected.status, 1);
  assert.equal(rejected.stdout, "");
  assert.match(rejected.stderr, /paso_2: importe_o_moneda_distintos/);
});
