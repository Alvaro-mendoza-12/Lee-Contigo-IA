"use client";

import { useId, useState } from "react";
import offers from "@/servidor-cuentas/offers.json";
import styles from "@/app/panel/panel.module.css";

export function PaymentPreview({ kind }: { kind?: "family" | "school" }) {
  const available = offers.filter((o) => !kind || o.kind === kind);
  const [planId, setPlan] = useState(available[0].id);
  const [blocks, setBlocks] = useState("1");
  const selected = available.find((o) => o.id === planId) ?? available[0];
  const units = selected.kind === "school" ? Number(blocks) : 1;
  const valid = Number.isInteger(units) && units >= 1 && units <= 100;
  const summary = useId();
  const amount = new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: selected.currency,
  });
  return (
    <section className={styles.card} aria-labelledby={summary}>
      <h2 id={summary}>Muestra de pago</h2>
      <p>
        Explora los precios propuestos para Perú. Los cobros están
        deshabilitados durante el piloto.
      </p>
      <div className={styles.form}>
        <label>
          Plan de muestra
          <select value={selected.id} onChange={(e) => setPlan(e.target.value)}>
            {available.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {selected.kind === "school" && (
          <label>
            Bloques de 25 lectores
            <input
              type="number"
              min={1}
              max={100}
              value={blocks}
              onChange={(e) => setBlocks(e.target.value)}
              aria-invalid={!valid}
            />
          </label>
        )}
        <div aria-live="polite">
          {valid ? (
            <>
              <div className={styles.price}>
                {amount.format((selected.unitPriceMinor * units) / 100)}
              </div>
              <p>
                {selected.unitSeats * units} plazas ·{" "}
                {selected.period === "annual" ? "por año" : "por mes"}
              </p>
            </>
          ) : (
            <p>Escribe entre 1 y 100 bloques.</p>
          )}
        </div>
        <button type="button" className={styles.primary} disabled>
          Pagar · solo demostración
        </button>
      </div>
    </section>
  );
}
