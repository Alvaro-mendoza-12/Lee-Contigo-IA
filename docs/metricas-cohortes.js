// Modelo de cierres agregados. Funciona en Node y como script clásico al abrir el archivo HTML local.
(function () {
  "use strict";
  const plans = {
    "individual-month": "Individual mensual",
    "family-month": "Familia mensual",
    "family-year": "Familia anual",
    "school-reader-month": "Colegio mensual por lector",
    "school-reader-year": "Colegio anual por lector",
    "school-month": "Colegio por bloque (histórico)",
  };
  const channels = {
    referencia: "Recomendación adulta",
    directo: "Venta directa",
    alianza: "Alianza",
    publicidad: "Campaña pagada",
    organico: "Orgánico",
    otro: "Otro canal",
  };
  const dimensions = ["cohorte", "plan", "canal", "mes", "cierre"];
  const counts = {
    ofertas: "Compradores únicos con primera oferta",
    altas: "Primeros compradores con pago",
    vencen: "Contratos elegibles para renovar",
    renuevan: "Renovaciones cobradas de esos vencimientos",
    pagos: "Abonos conciliados en el mes",
  };
  const money = {
    bruto: "Cobros brutos de caja (S/)",
    devoluciones: "Devoluciones de caja (S/)",
    ingreso: "Ingreso neto devengado tras impuestos y devoluciones (S/)",
    comision: "Comisión atribuida al servicio del mes (S/)",
    tecnologia: "IA, almacenamiento y uso variable (S/)",
    contenido: "Derechos y revisión variables (S/)",
    soporte: "Soporte directo con horas valorizadas (S/)",
    captacion: "Captación, gastos y horas comerciales (S/)",
  };
  const demoFields = {
    demos: "Demos guiadas a adultos (sesiones)",
    cortesias: "Cuentas adultas con primera licencia gratuita",
    sesiones_demo: "Sesiones de lectura gratuitas agregadas",
    gasto_demo: "Costo medido de demos y cortesías (S/)",
  };
  const fields = [
    ...dimensions,
    ...Object.keys(counts),
    "cuentas_mes",
    ...Object.keys(money),
    ...Object.keys(demoFields),
  ];
  const key = (row) =>
    [
      row.cohorte,
      row.plan,
      row.canal,
      row.mes,
      row.cierre === "demo" ? "demo" : "comercial",
    ].join("|");
  const group = (row) => [row.cohorte, row.plan, row.canal].join("|");
  const monthValid = (month) => /^20\d\d-(0[1-9]|1[0-2])$/.test(month);
  const indexOfMonth = (value) =>
    Number(value.slice(0, 4)) * 12 + Number(value.slice(5));
  const round = (value) => Math.round(value * 100) / 100;
  const divide = (a, b) => (b > 0 ? a / b : null);
  function parseRow(input, latestMonth) {
    const row = {};
    for (const name of dimensions) row[name] = String(input[name] ?? "");
    if (
      !monthValid(row.cohorte) ||
      !monthValid(row.mes) ||
      row.mes < row.cohorte ||
      row.mes > latestMonth
    )
      throw Error("Revisa los meses de la cohorte y del cierre.");
    if (
      !Object.hasOwn(plans, row.plan) ||
      !Object.hasOwn(channels, row.canal) ||
      !["demo", "abierto", "cerrado"].includes(row.cierre)
    )
      throw Error("Selecciona plan, canal y estado válidos.");
    for (const field of fields.slice(dimensions.length)) {
      const raw = input[field];
      if ((row.cierre === "demo") !== Object.hasOwn(demoFields, field)) {
        if (
          raw !== undefined &&
          raw !== null &&
          raw !== "" &&
          Number(raw) !== 0
        )
          throw Error(
            "La demo y la actividad pagada se registran en filas separadas.",
          );
        row[field] = null;
        continue;
      }
      if (raw === undefined || raw === null || raw === "") {
        if (row.cierre !== "abierto")
          throw Error(
            "El registro requiere medir todos sus campos. Usa cero solo cuando esté comprobado.",
          );
        row[field] = null;
        continue;
      }
      if (!/^-?\d+(?:\.\d{1,2})?$/.test(String(raw)))
        throw Error(
          "Usa cifras con hasta dos decimales y punto decimal en el CSV.",
        );
      const n = Number(raw);
      const integer =
        Object.hasOwn(counts, field) ||
        (Object.hasOwn(demoFields, field) && field !== "gasto_demo");
      if (
        Math.abs(n) > 100000000 ||
        (n < 0 && field !== "ingreso") ||
        (integer && !Number.isInteger(n))
      )
        throw Error("Hay un importe o un recuento fuera de rango.");
      row[field] = n;
    }
    if (row.ofertas > 0 && row.cohorte !== row.mes)
      throw Error(
        "Cuenta las primeras ofertas en el mes de origen de la cohorte.",
      );
    if (row.renuevan > 0 && (row.vencen === null || row.renuevan > row.vencen))
      throw Error(
        "Las renovaciones deben pertenecer a los vencimientos registrados.",
      );
    if (row.vencen > 0 && indexOfMonth(row.cohorte) > eligibilityCutoff(row.plan, row.mes))
      throw Error("El vencimiento aún no puede pertenecer a esta cohorte.");
    if (row.cierre === "cerrado" && row.pagos > 0 !== row.bruto > 0)
      throw Error("Comprueba que los abonos y su importe bruto coincidan.");
    if (row.cierre === "cerrado" && row.altas > row.pagos)
      throw Error("Cada alta del mes requiere un abono conciliado.");
    return row;
  }
  function validate(input, latestMonth) {
    if (!Array.isArray(input) || input.length > 2500)
      throw Error("Admite hasta 2.500 cierres.");
    const seen = new Set(),
      totals = new Map();
    const rows = input.map((raw, i) => {
      try {
        return parseRow(raw, latestMonth);
      } catch (e) {
        throw Error("Fila " + (i + 1) + ". " + e.message);
      }
    });
    for (const row of rows.slice().sort((a, b) => a.mes.localeCompare(b.mes))) {
      if (seen.has(key(row)))
        throw Error("Hay dos filas para la misma cohorte, plan, canal y mes.");
      seen.add(key(row));
      if (row.cierre !== "cerrado") continue;
      const id = group(row),
        total = totals.get(id) || { ofertas: 0, altas: 0, altasPorMes: [] };
      total.ofertas += row.ofertas;
      total.altas += row.altas;
      totals.set(id, total);
      if (total.altas > total.ofertas)
        throw Error(
          "Las altas conciliadas superan las primeras ofertas cerradas de su cohorte.",
        );
      const threshold = eligibilityCutoff(row.plan, row.mes);
      const mature = total.altasPorMes.reduce(
        (sum, entry) => (entry.month <= threshold ? sum + entry.count : sum),
        0,
      );
      if (row.vencen > mature)
        throw Error(
          "Los vencimientos superan las altas con suficiente antigüedad en la cohorte.",
        );
      total.altasPorMes.push({
        month: indexOfMonth(row.mes),
        count: row.altas,
      });
    }
    return rows;
  }
  function eligibilityCutoff(plan, month) {
    if (plan === "school-reader-year" && !month.endsWith("-01")) return -Infinity;
    return indexOfMonth(month) - (plan === "family-year" ? 12 : 1);
  }
  function toCsv(rows) {
    return (
      "\uFEFF" +
      [
        fields.join(","),
        ...rows.map((r) => fields.map((f) => r[f] ?? "").join(",")),
      ].join("\r\n") +
      "\r\n"
    );
  }
  function csvLines(text) {
    if (text.length > 2000000) throw Error("El archivo supera 2 MB.");
    const lines = text
      .replace(/^\uFEFF/, "")
      .trimEnd()
      .split(/\r?\n/);
    if (!lines[0]) throw Error("Falta la cabecera CSV.");
    const delimiter = lines[0].includes(";") ? ";" : ",";
    return lines.map((l) =>
      l.split(delimiter).map((c) => c.trim().replace(/^"([^"]*)"$/, "$1")),
    );
  }
  function fromCsv(text, latestMonth, existing = []) {
    const [head, ...lines] = csvLines(text);
    if (head.join("|") !== fields.join("|"))
      throw Error("Usa las columnas y el orden de la plantilla de cohortes.");
    const rows = lines
      .filter((cols) => cols.length > 1 || cols[0] !== "")
      .map((cols) => {
        if (cols.length !== fields.length)
          throw Error("Número de columnas incorrecto.");
        return Object.fromEntries(fields.map((f, i) => [f, cols[i]]));
      });
    const keys = new Set(rows.map(key));
    if (keys.size !== rows.length)
      throw Error(
        "El archivo contiene dos filas para la misma cohorte, plan, canal y mes.",
      );
    return validate(
      [...existing.filter((row) => !keys.has(key(row))), ...rows],
      latestMonth,
    );
  }
  const controlFields = ["mes", "plan", "pagos", "bruto_centimos"];
  function controlCsv(text, latestMonth) {
    const [head, ...lines] = csvLines(text);
    if (head.join("|") !== controlFields.join("|"))
      throw Error(
        "Se requiere el CSV resumido del servidor con cuatro columnas.",
      );
    const keys = new Set();
    return lines
      .filter((cols) => cols.length > 1 || cols[0] !== "")
      .map((cols) => {
        const [mes, plan, count, amount] = cols,
          k = mes + "|" + plan;
        if (
          cols.length !== 4 ||
          !monthValid(mes) ||
          mes > latestMonth ||
          !Object.hasOwn(plans, plan) ||
          !/^\d+$/.test(count) ||
          !/^\d+$/.test(amount) ||
          Number(count) < 1 ||
          Number(amount) < 1 ||
          !Number.isSafeInteger(Number(count)) ||
          !Number.isSafeInteger(Number(amount)) ||
          keys.has(k)
        )
          throw Error("Fila de control no válida o duplicada.");
        keys.add(k);
        return {
          mes,
          plan,
          pagos: Number(count),
          bruto_centimos: Number(amount),
        };
      });
  }
  function cashDifferences(rows, control) {
    const totals = new Map();
    for (const r of rows.filter((r) => r.cierre === "cerrado")) {
      const k = r.mes + "|" + r.plan,
        v = totals.get(k) || [0, 0];
      v[0] += r.pagos;
      v[1] += Math.round(r.bruto * 100);
      totals.set(k, v);
    }
    const fromServer = new Map(
      control.map((r) => [r.mes + "|" + r.plan, [r.pagos, r.bruto_centimos]]),
    );
    return [...new Set([...totals.keys(), ...fromServer.keys()])]
      .sort()
      .map((k) => {
        const a = totals.get(k) || [0, 0],
          b = fromServer.get(k) || [0, 0];
        return {
          key: k,
          pagos: a[0] - b[0],
          bruto: round((a[1] - b[1]) / 100),
        };
      });
  }
  function summarize(rows) {
    const closed = rows.filter((r) => r.cierre === "cerrado");
    const total = Object.fromEntries(
      fields
        .slice(5)
        .map((k) => [k, round(closed.reduce((sum, r) => sum + r[k], 0))]),
    );
    const direct = round(
      total.comision + total.tecnologia + total.contenido + total.soporte,
    );
    const gross = round(total.ingreso - direct),
      cac = divide(total.captacion, total.altas);
    const contribution = divide(gross, total.cuentas_mes);
    const demos = rows.filter((r) => r.cierre === "demo");
    for (const field of Object.keys(demoFields))
      total[field] = round(demos.reduce((s, r) => s + r[field], 0));
    return {
      ...total,
      open: rows.filter((r) => r.cierre === "abierto").length,
      closed: closed.length,
      direct,
      gross,
      cac,
      conversion: divide(total.altas, total.ofertas),
      retention: divide(total.renuevan, total.vencen),
      margin: divide(gross, total.ingreso),
      payback:
        cac === null || contribution === null
          ? null
          : divide(cac, contribution),
      recovered: total.captacion > 0 ? gross >= total.captacion : null,
    };
  }
  function qualify(rows, plan, currentMonth) {
    const selected = rows.filter(
        (r) => r.plan === plan && (!currentMonth || r.mes < currentMonth),
      ),
      summary = summarize(selected),
      closed = selected.filter((r) => r.cierre === "cerrado");
    const school = plan.startsWith("school-"),
      min = school ? 2 : 10;
    const cohorts = new Map(),
      eligible = new Set(),
      spans = new Map();
    for (const r of closed) {
      const cohort = cohorts.get(r.cohorte) || { paid: 0, eligible: 0 };
      cohort.paid += r.altas;
      cohort.eligible += r.vencen;
      cohorts.set(r.cohorte, cohort);
      if (r.vencen > 0) eligible.add(r.mes);
      const id = group(r),
        months = spans.get(id) || new Set();
      months.add(r.mes);
      spans.set(id, months);
    }
    const gaps = [...spans.entries()].some(
      ([id, months]) =>
        indexOfMonth([...months].sort().at(-1)) -
          indexOfMonth(id.slice(0, 7)) +
          1 !==
        months.size,
    );
    const adequate = [...cohorts.values()].filter(
      (v) => v.paid >= min && v.eligible >= min,
    ).length;
    const target = school ? 0.9 : plan === "family-year" ? 0.65 : 0.91;
    let status = "Pendiente de ventas";
    if (summary.altas > 0) {
      status = "Ampliar la muestra";
      if (summary.open > 0 || gaps) status = "Hay cierres pendientes";
      else if (
        adequate >= 2 &&
        eligible.size >= 3 &&
        summary.vencen >= 2 * min
      ) {
        status =
          summary.margin !== null &&
          summary.margin >= 0.6 &&
          summary.cac !== null &&
          summary.payback !== null &&
          summary.payback <= (school ? 6 : 3) &&
          summary.retention >= target
            ? "Revisar inversión con el modelo a 24 meses"
            : "Ajustar la oferta antes de escalar";
        const lastClosed = closed
          .map((r) => r.mes)
          .sort()
          .at(-1);
        if (
          currentMonth &&
          indexOfMonth(currentMonth) - indexOfMonth(lastClosed) > 1
        )
          status = "Actualizar la evidencia del último mes vencido";
      }
    }
    return { summary, adequate, min, windows: eligible.size, target, status };
  }
  const api = {
    plans,
    channels,
    counts,
    money,
    demoFields,
    fields,
    key,
    validate,
    fromCsv,
    toCsv,
    controlCsv,
    cashDifferences,
    summarize,
    qualify,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.Cohortes = api;
})();
