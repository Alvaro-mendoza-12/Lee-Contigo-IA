"use client";

import { useState, type ReactNode } from "react";
import styles from "./panel.module.css";

export function TeamList({
  people,
}: {
  people: { id: string; email: string; row: ReactNode }[];
}) {
  const [search, setSearch] = useState("");
  const query = people.length > 1 ? search.trim().toLowerCase() : "";
  const visible = people.filter(({ email }) =>
    email.toLowerCase().includes(query),
  );
  return (
    <>
      {people.length > 1 && (
        <>
          <label className={styles.teamSearch}>
            Buscar en el equipo por correo
            <input
              type="search"
              value={search}
              maxLength={254}
              autoComplete="off"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <p className={styles.teamStatus} role="status">
            {query &&
              (visible.length === 0
                ? "No encontramos personas con ese correo."
                : `${visible.length} ${visible.length === 1 ? "resultado" : "resultados"}`)}
          </p>
        </>
      )}
      {visible.length > 0 && (
        <ul className={styles.rows}>
          {visible.map(({ id, row }) => (
            <li key={id}>{row}</li>
          ))}
        </ul>
      )}
    </>
  );
}
