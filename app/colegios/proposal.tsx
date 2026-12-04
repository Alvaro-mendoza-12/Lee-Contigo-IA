"use client";
import { useState } from "react";
import offers from "@/servidor-cuentas/offers.json";
import { supportLink } from "@/lib/support";
import s from "./school.module.css";

const school = offers.find((item) => item.id === "school-month")!;
const price = (blocks: number) =>
  new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: school.currency,
  }).format((blocks * school.unitPriceMinor) / 100);
export function SchoolProposal() {
  const [count, setCount] = useState(String(school.unitSeats));
  const seats = Number(count);
  const maximum = school.unitSeats * 100;
  const valid = Number.isSafeInteger(seats) && seats > 0 && seats <= maximum;
  const blocks = valid ? Math.ceil(seats / school.unitSeats) : 0;
  return (
    <section className={s.quote} aria-labelledby="estimate-title">
      <h2 id="estimate-title">Prepara una propuesta para dirección</h2>
      <p>
        Cuenta los lectores que usarían el espacio entre todos tus grupos. La
        referencia en Perú es {price(1)} finales al mes por cada bloque de{" "}
        {school.unitSeats} plazas.
      </p>
      <label className={s.field}>
        Lectores que necesitan plaza
        <input
          value={count}
          type="number"
          inputMode="numeric"
          min={1}
          max={maximum}
          step={1}
          onChange={(e) => setCount(e.target.value)}
          aria-invalid={!valid}
          aria-describedby="pilot-estimate"
        />
      </label>
      <p id="pilot-estimate" className={s.result} role="status">
        {valid ? (
          <>
            <span>
              {blocks} {blocks === 1 ? "bloque" : "bloques"} ·{" "}
              {blocks * school.unitSeats} plazas de capacidad
            </span>
            <strong>{price(blocks)} por mes</strong>
          </>
        ) : (
          `Escribe un número entero de lectores entre 1 y ${maximum}.`
        )}
      </p>
      {valid && (
        <a
          href={supportLink(
            "Consultar capacidad para mi institución",
            `Quisiera información sobre ${blocks} bloque(s) para ${seats} lectores.\n`,
          )}
        >
          Consultar esta capacidad con el equipo
        </a>
      )}
      <p className={s.note}>
        La estimación utiliza únicamente las cantidades que indiques. El cobro
        permanece deshabilitado.
      </p>
    </section>
  );
}
