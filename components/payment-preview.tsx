"use client";

import { useId, useState } from "react";
import offers from "@/servidor-cuentas/offers.json";
import {
  schoolOffers,
  schoolQuote,
  schoolYearOnMonthlyMinor,
  seatFromMonthPriceMinor,
  validReaders,
} from "@/servidor-cuentas/school-pricing.mjs";
import styles from "@/app/panel/panel.module.css";

const { monthly: schoolMonth, annual: schoolYear } = schoolOffers(offers);
const count = new Intl.NumberFormat("es-PE");
// July is the usual example of a reader who joins once the year has started.
const july = 7;

export function PaymentPreview({
  kind,
}: {
  kind?: "personal" | "family" | "school";
}) {
  const available = offers.filter((offer) => {
    if (kind === undefined) return true;
    const individual = offer.id === "individual-month";
    if (kind === "personal") return individual;
    return !individual && offer.kind === kind;
  });
  const [planId, setPlan] = useState(available[0].id);
  const [readers, setReaders] = useState(String(schoolMonth.minimumSeats));
  const selected = available.find((o) => o.id === planId) ?? available[0];
  const school = selected.kind === "school";
  const quantity = Number(readers);
  const valid = !school || validReaders(selected, quantity);
  const quote = school && valid ? schoolQuote(selected, quantity) : null;
  const totalMinor = quote ? quote.totalMinor : selected.unitPriceMinor;
  const seats = quote ? quote.seats : selected.unitSeats;
  const summary = useId();
  const hint = useId();
  const amount = new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: selected.currency,
  });
  const money = (minor: number) => amount.format(minor / 100);
  const period =
    selected.period !== "annual"
      ? "por mes"
      : school
        ? "por año lectivo (marzo a diciembre)"
        : "por año";
  return (
    <section className={styles.card} aria-labelledby={summary}>
      <h2 id={summary}>Muestra de pago</h2>
      <p>
        Explora los precios propuestos para Perú. Los cobros están
        deshabilitados durante el piloto.
      </p>
      <div className={styles.form}>
        {available.length > 1 ? (
          <label>
            Plan de muestra
            <select
              value={selected.id}
              onChange={(e) => setPlan(e.target.value)}
            >
              {available.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>
            <strong>{selected.label}</strong>
          </p>
        )}
        {school && (
          <>
            <label>
              Lectores del colegio
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={schoolYear.maximumSeats}
                step={1}
                value={readers}
                onChange={(e) => setReaders(e.target.value)}
                aria-invalid={!valid}
                aria-describedby={hint}
              />
            </label>
            <p id={hint}>
              Plazas para todo el colegio, compartidas por grados, grupos y
              docentes. Los docentes no ocupan plaza. Mínimo{" "}
              {schoolMonth.minimumSeats} lectores.
            </p>
          </>
        )}
        <div aria-live="polite">
          {valid ? (
            <>
              <div className={styles.price}>{money(totalMinor)}</div>
              <p>
                {count.format(seats)} {seats === 1 ? "plaza" : "plazas"} ·{" "}
                {period}
              </p>
              {quote?.minimumApplied && (
                <p>
                  Se cotizan {count.format(quote.seats)} plazas: es el mínimo
                  por colegio.
                </p>
              )}
              {quote && selected.period === "annual" && (
                <p>
                  Equivale a {money(quote.perReaderMinor)} por lector. Pagando
                  mes a mes, el año lectivo costaría{" "}
                  {money(schoolYearOnMonthlyMinor(offers, quantity))}. Ampliar
                  una plaza desde julio cuesta{" "}
                  {money(seatFromMonthPriceMinor(offers, july, 1, seats))}.
                </p>
              )}
              {quote && selected.period !== "annual" && (
                <p>
                  En los {schoolYear.schoolYear.months} meses del año lectivo:{" "}
                  {money(schoolYearOnMonthlyMinor(offers, quantity))}.
                </p>
              )}
            </>
          ) : (
            <p>
              Escribe un número entero entre 1 y{" "}
              {count.format(schoolYear.maximumSeats)} lectores.
            </p>
          )}
        </div>
        <button type="button" className={styles.primary} disabled>
          Pagar · solo demostración
        </button>
      </div>
    </section>
  );
}
