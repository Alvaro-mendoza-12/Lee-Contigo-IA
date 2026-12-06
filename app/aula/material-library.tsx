"use client";
import Link from "next/link";
import { useState } from "react";
import {
  allowsReaderProcessing,
  stages,
  type Dashboard,
  type LibraryMaterial,
} from "@/lib/learning";
import { DestinationOptions, SchoolForm } from "./forms";
import styles from "./learning.module.css";

function searchKey(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}
export function MaterialLibrary({
  space,
  data,
  material,
  missing,
}: {
  space: string;
  data: Dashboard;
  material: LibraryMaterial | null;
  missing: boolean;
}) {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [count, setCount] = useState(12);
  const needle = searchKey(query);
  const items = (data.materials ?? []).filter(
    (item) =>
      (!stage || item.level === stage) &&
      searchKey(item.title).includes(needle),
  );
  const canAssign =
    data.active &&
    data.profiles.some((p) => !p.archived && allowsReaderProcessing(p));
  return (
    <section
      id="materiales"
      className={styles.card}
      aria-labelledby="biblioteca-materiales"
    >
      <h2 id="biblioteca-materiales">Biblioteca de materiales</h2>
      {!data.materials?.length ? (
        <p>
          Tus lecturas preparadas aparecerán aquí. Puedes guardar una actividad
          antes de elegir sus lectores.
        </p>
      ) : (
        <>
          <div className={styles.filters}>
            <label>
              Buscar por título
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCount(12);
                }}
              />
            </label>
            <label>
              Filtrar por etapa
              <select
                value={stage}
                onChange={(e) => {
                  setStage(e.target.value);
                  setCount(12);
                }}
              >
                <option value="">Todas las etapas</option>
                {Object.entries(stages).map(([key, s]) => (
                  <option key={key} value={key}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p aria-live="polite">
            {items.length === 1
              ? "1 material disponible"
              : `${items.length} materiales disponibles`}
          </p>
          <ul className={styles.roster}>
            {items.slice(0, count).map((item) => (
              <li key={item.id}>
                <Link
                  prefetch={false}
                  href={
                    "/aula?" +
                    new URLSearchParams({ espacio: space, material: item.id }) +
                    "#material-elegido"
                  }
                  aria-current={material?.id === item.id ? "page" : undefined}
                >
                  {item.title}
                </Link>
                <small>
                  {item.format === "book" ? "Libro de aula · " : ""}
                  {stages[item.level].name} ·{" "}
                  {item.origin === "mine"
                    ? "Mi material"
                    : item.origin === "workspace"
                      ? "Del equipo"
                      : item.origin === "editorial"
                        ? "Colección original de LeeContigo"
                        : "Sin autor registrado"}
                </small>
              </li>
            ))}
          </ul>
          {count < items.length && (
            <button
              type="button"
              className="button"
              onClick={() => setCount(count + 12)}
            >
              Ver más materiales
            </button>
          )}
        </>
      )}
      {missing && (
        <p role="status">Ese material ya no está disponible para tu cuenta.</p>
      )}
      {material && (
        <article
          key={material.id}
          id="material-elegido"
          className={styles.preview}
        >
          <h3>{material.title}</h3>
          <p>
            {material.format === "book" ? "Libro de aula · " : ""}
            {stages[material.level].name}
          </p>
          <details className={styles.disclosure}>
            <summary>
              {material.format === "book"
                ? "Revisar texto del libro"
                : "Revisar texto, pregunta y pista"}
            </summary>
            <p className={styles.story}>{material.passage}</p>
            {material.format !== "book" && (
              <>
                <strong>{material.question}</strong>
                <ol>
                  {material.choices.map((choice, i) => (
                    <li key={choice}>
                      {choice}
                      {i === material.correct ? " (respuesta correcta)" : ""}
                    </li>
                  ))}
                </ol>
                <p>Pista: {material.hint}</p>
              </>
            )}
          </details>
          {canAssign && (
            <SchoolForm
              space={space}
              operation="reuse-material"
              button={
                material.format === "book"
                  ? "Asignar este libro"
                  : "Asignar este material"
              }
            >
              <input type="hidden" name="materialId" value={material.id} />
              <label>
                Destinatario de esta asignación
                <select name="target" required>
                  <DestinationOptions data={data} />
                </select>
              </label>
              <label className={styles.check}>
                <input type="checkbox" name="rights" required /> Tengo permiso
                para compartir este material con los lectores elegidos.
              </label>
            </SchoolForm>
          )}
          <details className={styles.disclosure}>
            <summary>Retirar material de circulación</summary>
            <SchoolForm
              space={space}
              operation="withdraw-material"
              button="Confirmar retirada"
            >
              <input type="hidden" name="materialId" value={material.id} />
              <label className={styles.check}>
                <input type="checkbox" required name="confirm" /> Quiero retirar
                este material de todas sus lecturas. Se eliminarán el texto, la
                pregunta y las asignaciones pendientes. Los informes conservarán
                los resultados terminados.
              </label>
            </SchoolForm>
          </details>
        </article>
      )}
    </section>
  );
}
