import { pathToFileURL } from "node:url";
import offers from "./offers.json" with { type: "json" };
import { billedSeats, schoolAnnualId, schoolPriceMinor, schoolYearTerm, validReaders } from "./school-pricing.mjs";

const day = 86_400_000;
const fields = {
  quote: ["client", "plan", "quantity", "previous"],
  cancel: [],
  decline: ["ref", "amountMinor", "currency"],
  confirm: ["ref", "amountMinor", "currency"],
  receipt: ["ref"],
  refund: ["ref", "amountMinor", "currency"],
  inspect: [],
};

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function testId(value) {
  requireValue(
    typeof value === "string" && /^TEST-[A-Z0-9-]{1,48}$/.test(value),
    "id_sintetico_requerido",
  );
  return value;
}

function calendarEnd(start, period, anchor) {
  const date = new Date(start);
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + (period === "annual" ? 12 : 1));
  const last = new Date(date);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(anchor, last.getUTCDate()));
  return date.getTime();
}

function orderStatus(order, now) {
  if (order.cancelledAt !== null) return "cancelled";
  if (order.confirmedAt === null)
    return now >= order.quoteUntil ? "expired" : "pending";
  if (order.refundedMinor === order.amountMinor) return "refunded";
  return order.refundedMinor ? "partially_refunded" : "confirmed";
}

function subscriptionStatus(order, status, now) {
  if (status === "cancelled" || status === "expired" || status === "refunded")
    return status;
  if (order.confirmedAt === null) return "awaiting_payment";
  if (now < order.startsAt) return "scheduled";
  return now < order.endsAt ? "active" : "expired";
}

function paymentStatus(order, status) {
  if (order.confirmedAt !== null)
    return status === "confirmed" ? "paid" : status;
  if (order.paymentFailures > 0) return "declined";
  return status === "pending" ? "pending" : "unpaid";
}

// A transcript is the complete replayable input. It cannot address any external account, database or provider.
export function simulateBilling(steps) {
  requireValue(
    Array.isArray(steps) && steps.length > 0 && steps.length <= 500,
    "lote_invalido",
  );
  const orders = new Map();
  const references = new Map();
  let now = 0;
  for (const [i, step] of steps.entries()) {
    try {
      requireValue(
        step &&
          typeof step === "object" &&
          typeof step.op === "string" &&
          Object.hasOwn(fields, step.op),
        "operacion_invalida",
      );
      requireValue(
        Object.keys(step).every((key) =>
          ["at", "op", "order", ...fields[step.op]].includes(key),
        ),
        "campo_invalido",
      );
      requireValue(
        typeof step.at === "string" &&
          /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(step.at),
        "fecha_utc_invalida",
      );
      const at = Date.parse(step.at);
      requireValue(
        Number.isFinite(at) &&
          new Date(at).toISOString() === step.at &&
          at >= now,
        "fecha_utc_invalida",
      );
      now = at;
      const id = testId(step.order);
      const order = orders.get(id);
      if (step.op === "quote") {
        const offer = offers.find((item) => item.id === step.plan);
        const client = testId(step.client);
        // Families buy one plan; a school quotes its readers (seats per school).
        const qty = step.quantity;
        const school = offer?.kind === "school";
        requireValue(
          offer && (school ? validReaders(offer, qty) : qty === 1),
          "plan_o_cantidad_invalida",
        );
        const previous =
          step.previous === undefined ? null : testId(step.previous);
        if (order) {
          requireValue(
            order.client === client &&
              order.plan === offer.id &&
              order.quantity === qty &&
              order.previous === previous,
            "pedido_conflictivo",
          );
          continue;
        }
        const history = [...orders.values()].filter(
          (item) => item.client === client,
        );
        requireValue(
          history.every((item) => item.kind === offer.kind),
          "segmento_distinto",
        );
        requireValue(
          !history.some((item) => orderStatus(item, now) === "pending"),
          "presupuesto_pendiente",
        );
        const booked = history
          .filter(
            (item) =>
              item.confirmedAt !== null &&
              orderStatus(item, now) !== "refunded",
          )
          .sort((a, b) => b.endsAt - a.endsAt)[0];
        requireValue(
          previous ? booked?.id === previous : !booked || booked.endsAt <= now,
          "renovacion_invalida",
        );
        requireValue(
          !booked || booked.startsAt <= now,
          "periodo_futuro_existente",
        );
        orders.set(id, {
          id,
          client,
          plan: offer.id,
          kind: offer.kind,
          period: offer.period,
          quantity: qty,
          seats: school ? billedSeats(offer, qty) : offer.unitSeats * qty,
          amountMinor: school
            ? schoolPriceMinor(offer, qty)
            : offer.unitPriceMinor * qty,
          currency: offer.currency,
          previous,
          createdAt: now,
          quoteUntil: now + 3 * day,
          cancelledAt: null,
          confirmedAt: null,
          startsAt: null,
          endsAt: null,
          anchor: null,
          confirmation: null,
          paymentFailures: 0,
          receipt: null,
          refunds: [],
          refundedMinor: 0,
        });
        continue;
      }
      requireValue(order, "pedido_desconocido");
      if (step.op === "inspect") continue;
      const status = orderStatus(order, now);
      if (step.op === "cancel") {
        if (status === "cancelled") continue;
        requireValue(status === "pending", "solo_presupuesto_pendiente");
        order.cancelledAt = now;
        continue;
      }
      const ref = testId(step.ref);
      const priorRef = references.get(ref);
      if (priorRef) {
        requireValue(
          priorRef.op === step.op &&
            priorRef.order === id &&
            priorRef.amountMinor === step.amountMinor &&
            priorRef.currency === step.currency,
          "referencia_conflictiva",
        );
        continue;
      }
      if (step.op === "confirm" || step.op === "decline") {
        requireValue(status === "pending", "solo_presupuesto_pendiente");
        requireValue(
          step.amountMinor === order.amountMinor &&
            step.currency === order.currency,
          "importe_o_moneda_distintos",
        );
      }
      if (step.op === "decline") {
        order.paymentFailures++;
      } else if (step.op === "confirm") {
        const previous = order.previous && orders.get(order.previous);
        requireValue(
          !previous || orderStatus(previous, now) !== "refunded",
          "renovacion_invalida",
        );
        const contiguous = previous && previous.endsAt >= now;
        order.startsAt = contiguous ? previous.endsAt : now;
        order.anchor = contiguous
          ? previous.anchor
          : new Date(now).getUTCDate();
        if (order.plan === schoolAnnualId) {
          const annual = offers.find((offer) => offer.id === order.plan);
          Object.assign(order, schoolYearTerm(annual, order.startsAt));
        } else {
          order.endsAt = calendarEnd(order.startsAt, order.period, order.anchor);
        }
        order.confirmedAt = now;
        order.confirmation = ref;
      } else if (step.op === "receipt") {
        requireValue(
          order.confirmedAt !== null && !order.receipt,
          "constancia_no_disponible",
        );
        order.receipt = { ref, at: now, fiscal: false };
      } else {
        requireValue(
          order.confirmedAt !== null &&
            step.currency === order.currency &&
            Number.isSafeInteger(step.amountMinor) &&
            step.amountMinor > 0 &&
            step.amountMinor <= order.amountMinor - order.refundedMinor,
          "devolucion_invalida",
        );
        order.refunds.push({ ref, at: now, amountMinor: step.amountMinor });
        order.refundedMinor += step.amountMinor;
      }
      references.set(ref, {
        op: step.op,
        order: id,
        amountMinor: step.amountMinor,
        currency: step.currency,
      });
    } catch (error) {
      throw new Error("paso_" + (i + 1) + ": " + error.message);
    }
  }
  return {
    mode: "sandbox",
    fiscal: false,
    registersSales: false,
    asOf: new Date(now).toISOString(),
    orders: [...orders.values()].map((order) => {
      const status = orderStatus(order, now);
      const subscription = subscriptionStatus(order, status, now);
      return {
        ...order,
        status,
        paymentStatus: paymentStatus(order, status),
        subscriptionStatus: subscription,
        activeSeats: subscription === "active" ? order.seats : 0,
      };
    }),
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of process.stdin) {
      size += chunk.length;
      requireValue(size <= 262144, "entrada_demasiado_grande");
      chunks.push(chunk);
    }
    const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    process.stdout.write(
      JSON.stringify(simulateBilling(input), null, 2) + "\n",
    );
  } catch (error) {
    process.stderr.write(
      (error instanceof SyntaxError ? "json_invalido" : error.message) + "\n",
    );
    process.exitCode = 1;
  }
}
