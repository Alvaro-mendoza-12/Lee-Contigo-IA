"use client";
import { Printer } from "lucide-react";
import styles from "./semana.module.css";

/** Opens the browser's print dialog, which can also save the summary as PDF. */
export function PrintSummary() {
  return (
    <button
      type="button"
      className={styles.printButton}
      onClick={() => window.print()}
    >
      <Printer size={18} aria-hidden="true" />
      Imprimir o guardar en PDF
    </button>
  );
}
