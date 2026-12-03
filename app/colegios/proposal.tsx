"use client";

import { useState } from "react";
import styles from "./school.module.css";

const pricePerClass = 120;
const currency = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  maximumFractionDigits: 0,
});

export function SchoolProposal({ contact }: { contact?: string }) {
  const [count, setCount] = useState("1");
  const classrooms = Number(count);
  const valid =
    Number.isSafeInteger(classrooms) && classrooms >= 1 && classrooms <= 99;
  const estimate = valid ? currency.format(classrooms * pricePerClass) : "";
  const mail =
    contact && valid
      ? `mailto:${contact}?${new URLSearchParams({
          subject: "Consulta institucional sobre el piloto de lectura",
          body: `Quisiera evaluar el piloto de cuatro semanas para ${classrooms} aula(s). El importe de referencia antes de impuestos es ${estimate}. ¿Podemos revisar disponibilidad y condiciones?`,
        })
          .toString()
          .replaceAll("+", "%20")}`
      : undefined;
  return (
    <section className={styles.quote} aria-labelledby="estimate-title">
      <h2 id="estimate-title">Prepara una propuesta para dirección</h2>
      <p>
        Precio propuesto del piloto en Perú: <strong>S/ 120 por aula</strong>{" "}
        por las cuatro semanas, antes de impuestos. La institución y el equipo
        confirman fechas, precio final y alcance antes de contratar.
      </p>
      <label className={styles.field}>
        Número de aulas
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={99}
          step={1}
          value={count}
          onChange={(event) => setCount(event.target.value)}
          aria-invalid={!valid}
          aria-describedby="pilot-estimate"
        />
      </label>
      <p id="pilot-estimate" className={styles.result} role="status">
        {valid ? (
          <>
            Total de referencia por cuatro semanas <strong>{estimate}</strong>
          </>
        ) : (
          "Escribe un número entero de aulas entre 1 y 99."
        )}
      </p>
      <div className={styles.actions}>
        <button
          type="button"
          className="button"
          onClick={() => window.print()}
          disabled={!valid}
        >
          Imprimir o guardar propuesta
        </button>
        {mail && <a href={mail}>Consultar al equipo por correo</a>}
      </div>
      <p className={styles.note}>
        Esta estimación se calcula en tu navegador. Puedes compartirla con quien
        aprueba el presupuesto del colegio.
      </p>
    </section>
  );
}
