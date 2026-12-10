"use client";
import { useState } from "react";
import offers from "@/servidor-cuentas/offers.json";
import {
  annualTiers,
  schoolOffers,
  schoolQuote,
  schoolMonthsFrom,
  schoolYearOnMonthlyMinor,
  seatFromMonthPriceMinor,
  validReaders,
} from "@/servidor-cuentas/school-pricing.mjs";
import { supportLink } from "@/lib/support";
import s from "./school.module.css";

const { monthly, annual } = schoolOffers(offers);
const amount = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: annual.currency,
});
const money = (minor: number) => amount.format(minor / 100);
const count = new Intl.NumberFormat("es-PE");
const monthName = new Intl.DateTimeFormat("es-PE", {
  month: "long",
  timeZone: "UTC",
});
const months = Array.from({ length: annual.schoolYear.months }, (_, i) => {
  const number = annual.schoolYear.firstMonth + i;
  return { number, label: monthName.format(Date.UTC(2026, number - 1, 1)) };
});
type Period = "annual" | "monthly";

export function SchoolProposal() {
  const [readers, setReaders] = useState(String(annual.minimumSeats));
  const [period, setPeriod] = useState<Period>("annual");
  const quantity = Number(readers);
  const offer = period === "annual" ? annual : monthly;
  const valid = validReaders(offer, quantity);
  const quote = valid ? schoolQuote(offer, quantity) : null;
  const yearOnMonthly = valid ? schoolYearOnMonthlyMinor(offers, quantity) : 0;
  const periodName = period === "annual" ? "por año lectivo" : "por mes";
  return (
    <section className={s.quote} aria-labelledby="estimate-title">
      <h2 id="estimate-title">Prepara una propuesta para dirección</h2>
      <p>
        Cuenta los lectores de todos los grados y grupos que usarían LeeContigo.
        Las plazas se comparten entre sus grupos y el equipo docente no ocupa
        plazas. La referencia en Perú es {money(annual.unitPriceMinor)} por
        lector al año lectivo (marzo a diciembre) o{" "}
        {money(monthly.unitPriceMinor)} por lector al mes, con un mínimo de{" "}
        {annual.minimumSeats} lectores.
      </p>
      <label className={s.field}>
        Lectores que necesitan plaza
        <input
          value={readers}
          type="number"
          inputMode="numeric"
          min={1}
          max={annual.maximumSeats}
          step={1}
          onChange={(e) => setReaders(e.target.value)}
          aria-invalid={!valid}
          aria-describedby="pilot-estimate"
        />
      </label>
      <fieldset className={s.choice}>
        <legend>Periodo del presupuesto</legend>
        <label>
          <input
            type="radio"
            name="periodo"
            value="annual"
            checked={period === "annual"}
            onChange={() => setPeriod("annual")}
          />
          Año lectivo completo
        </label>
        <label>
          <input
            type="radio"
            name="periodo"
            value="monthly"
            checked={period === "monthly"}
            onChange={() => setPeriod("monthly")}
          />
          Mensual
        </label>
      </fieldset>
      <p id="pilot-estimate" className={s.result} role="status">
        {quote ? (
          <>
            <span>
              {count.format(quote.seats)} plazas de lector
              {quote.minimumApplied
                ? ` (mínimo por colegio; usarías ${count.format(quantity)})`
                : ""}
            </span>
            <strong>
              {money(quote.totalMinor)} {periodName}
            </strong>
            <span>
              {period === "annual"
                ? `Equivale a ${money(quote.perReaderMinor)} por lector. Pagando mes a mes serían ${money(yearOnMonthly)}.`
                : `En los ${annual.schoolYear.months} meses del año lectivo: ${money(yearOnMonthly)}.`}
            </span>
          </>
        ) : (
          `Escribe un número entero de lectores entre 1 y ${count.format(annual.maximumSeats)}.`
        )}
      </p>
      {quote && (
        <a
          href={supportLink(
            "Consultar plazas para mi colegio",
            `Quisiera una propuesta de ${quote.seats} plazas para ${quantity} lectores.\n` +
              `Referencia en LeeContigo: ${money(quote.totalMinor)} ${periodName}.\n`,
          )}
        >
          Consultar esta propuesta con el equipo
        </a>
      )}
      <p className={s.note}>
        Tramos del año lectivo:{" "}
        {annualTiers(annual)
          .map(
            ({ from, to, unitPriceMinor }) =>
              (to === null
                ? "desde el lector " + count.format(from)
                : "del lector " +
                  count.format(from) +
                  " al " +
                  count.format(to)) +
              ", " +
              money(unitPriceMinor),
          )
          .join(" · ")}
        . Precios de referencia en soles con IGV incluido. El pago está en
        demostración.
      </p>
      <SeatExpansion />
    </section>
  );
}

function SeatExpansion() {
  const [purchased, setPurchased] = useState(String(annual.minimumSeats));
  const [additional, setAdditional] = useState("1");
  const [month, setMonth] = useState(7);
  const seats = Number(purchased);
  const added = Number(additional);
  const validSeats =
    validReaders(annual, seats) && seats >= annual.minimumSeats;
  const validAdditional =
    Number.isSafeInteger(added) &&
    added > 0 &&
    seats + added <= annual.maximumSeats;
  const valid = validSeats && validAdditional;
  const monthsLeft = schoolMonthsFrom(annual, month);
  const price = valid
    ? seatFromMonthPriceMinor(offers, month, added, seats)
    : 0;
  return (
    <details className={s.expansion}>
      <summary>Calcular plazas adicionales para un plan anual</summary>
      <p>
        Las plazas que ya tienes se mantienen. Las nuevas se calculan únicamente
        por los meses que faltan, incluido el mes de alta, con el tope de su
        tramo anual.
      </p>
      <div className={s.expansionFields}>
        <label className={s.field}>
          Plazas contratadas
          <input
            type="number"
            step={1}
            min={annual.minimumSeats}
            max={annual.maximumSeats}
            value={purchased}
            onChange={(e) => setPurchased(e.target.value)}
            aria-invalid={!validSeats}
            aria-describedby="expansion-result"
          />
        </label>
        <label className={s.field}>
          Plazas adicionales
          <input
            type="number"
            step={1}
            min={1}
            max={annual.maximumSeats}
            value={additional}
            onChange={(e) => setAdditional(e.target.value)}
            aria-invalid={!validAdditional}
            aria-describedby="expansion-result"
          />
        </label>
        <label className={s.field}>
          Mes de alta
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {months.map(({ number, label }) => (
              <option key={number} value={number}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p id="expansion-result" role="status" className={s.result}>
        {valid ? (
          <>
            <strong>{money(price)} por la ampliación</strong>
            <span>
              {count.format(seats + added)} plazas en total durante {monthsLeft}{" "}
              {monthsLeft === 1 ? "mes restante" : "meses restantes"} del año
              lectivo.
            </span>
          </>
        ) : (
          `Usa cantidades enteras. Las plazas contratadas empiezan en ${annual.minimumSeats} y el total admite hasta ${count.format(annual.maximumSeats)}.`
        )}
      </p>
    </details>
  );
}
