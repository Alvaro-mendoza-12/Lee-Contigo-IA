"use client";

import Link from "next/link";
import { useState } from "react";
import {
  stages,
  type LearningProfile,
  type LearningGroup,
} from "@/lib/learning";
import styles from "./learning.module.css";

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export function ReaderDirectory({
  profiles,
  groups,
  space,
  family,
}: {
  profiles: Omit<LearningProfile, "syntheticDeclaredAt" | "guardianId">[];
  groups: Pick<LearningGroup, "id" | "name" | "course">[];
  space: string;
  family: boolean;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [status, setStatus] = useState("");
  const matches = profiles.filter(
    (p) =>
      normalize(p.alias).includes(normalize(query)) &&
      (!group || p.groupId === group) &&
      (!status ||
        (status === "archived"
          ? Boolean(p.archived)
          : !p.archived &&
            (status === "pending"
              ? p.assigned > p.finished
              : status === "review"
                ? p.finished > p.understood
                : p.assigned === 0))),
  );
  return (
    <>
      {!family && (
        <div className={styles.filters}>
          <label>
            Buscar por alias
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Filtrar por grupo
            <select value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">Todos mis grupos</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {g.course}
                </option>
              ))}
            </select>
          </label>
          <label>
            Actividad del lector
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos los lectores</option>
              <option value="pending">Con tareas pendientes</option>
              <option value="review">Con respuestas para conversar</option>
              <option value="new">Sin actividad asignada</option>
              <option value="archived">Archivados</option>
            </select>
          </label>
        </div>
      )}
      {!family && (
        <p role="status">
          {matches.length} de {profiles.length} perfiles visibles
        </p>
      )}
      {matches.length ? (
        <ul className={styles.roster}>
          {matches.map((p) => (
            <li key={p.id}>
              <div>
                <strong>{p.alias}</strong>
                <small>
                  {p.archived ? "Perfil archivado" : stages[p.level].name} ·{" "}
                  {p.finished} de {p.assigned} actividades terminadas
                </small>
              </div>
              <Link
                prefetch={false}
                href={
                  "/aula?" +
                  new URLSearchParams({ espacio: space, perfil: p.id }) +
                  "#perfil"
                }
              >
                Ver progreso<span className="sr-only"> de {p.alias}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <button
          className="text-button"
          type="button"
          onClick={() => {
            setQuery("");
            setGroup("");
            setStatus("");
          }}
        >
          Quitar filtros y ver el directorio
        </button>
      )}
    </>
  );
}
