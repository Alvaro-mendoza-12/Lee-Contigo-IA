import { pathToFileURL } from "node:url";
// school-month (blocks of 25) only appears in historical ledgers.
const plans = new Set([
  "individual-month",
  "family-month",
  "family-year",
  "school-reader-month",
  "school-reader-year",
  "school-month",
]);
const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "2-digit",
});
export function summarizeLedger(entries) {
  if (!Array.isArray(entries))
    throw Error("Se esperaba la lista JSON del historial de cobros.");
  const months = new Map(),
    seenOrders = new Set();
  for (const entry of entries) {
    if (
      !entry ||
      typeof entry.orderId !== "string" ||
      !entry.orderId ||
      seenOrders.has(entry.orderId) ||
      !plans.has(entry.planId) ||
      !["cycle", "expansion"].includes(entry.type) ||
      entry.currency !== "PEN" ||
      !Number.isSafeInteger(entry.paidAt) ||
      !Number.isSafeInteger(entry.amountMinor) ||
      entry.amountMinor <= 0
    )
      throw Error(
        "El historial contiene una orden no válida, duplicada o de moneda/plan sin soporte.",
      );
    seenOrders.add(entry.orderId);
    const date = new Date(entry.paidAt);
    if (Number.isNaN(date.getTime()))
      throw Error("Fecha de operación inválida.");
    const parts = Object.fromEntries(
      formatter.formatToParts(date).map((part) => [part.type, part.value]),
    );
    const month = parts.year + "-" + parts.month;
    if (!/^20\d\d-\d\d$/.test(month))
      throw Error("Fecha de operación fuera de rango.");
    const k = month + "," + entry.planId;
    const sum = months.get(k) || { count: 0, minor: 0 };
    sum.count++;
    sum.minor += entry.amountMinor;
    if (!Number.isSafeInteger(sum.minor))
      throw Error("El importe agregado supera el límite.");
    months.set(k, sum);
  }
  return (
    [
      "mes,plan,pagos,bruto_centimos",
      ...[...months.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, sum]) => [key, sum.count, sum.minor].join(",")),
    ].join("\n") + "\n"
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    let size = 0;
    const chunks = [];
    for await (const chunk of process.stdin) {
      size += chunk.length;
      if (size > 64 * 1024 * 1024) throw Error("El historial supera 64 MB.");
      chunks.push(chunk);
    }
    let entries;
    try {
      entries = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw Error("La entrada debe ser el JSON del comando ledger.");
    }
    process.stdout.write(summarizeLedger(entries));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
