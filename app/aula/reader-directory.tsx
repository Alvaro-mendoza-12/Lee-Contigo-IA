"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  stages,
  readingsForReview,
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

const activityOptions = [
  { value: "", label: "Todos los lectores" },
  { value: "pending", label: "Con tareas pendientes" },
  { value: "review", label: "Con respuestas para conversar" },
  { value: "new", label: "Sin actividad asignada" },
  { value: "archived", label: "Archivados" },
];

function useDirectoryFilters(groups: readonly { id: string }[]) {
  const params = useSearchParams();
  const group = params.get("grupo");
  const activity = params.get("actividad");
  return {
    group: groups.find(({ id }) => id === group)?.id ?? "",
    status:
      activityOptions.find(({ value }) => value === activity)?.value ?? "",
  };
}

function updateDirectoryFilters(changes: {
  grupo?: string;
  actividad?: string;
}) {
  const url = new URL(window.location.href);
  for (const [param, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(param, value);
    else url.searchParams.delete(param);
  }
  // Filter the current data while keeping the URL usable on a reload.
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}

function directoryHref(
  space: string,
  { group, status }: { group: string; status: string },
  profile?: string,
) {
  const params = new URLSearchParams({ espacio: space });
  if (group) params.set("grupo", group);
  if (status) params.set("actividad", status);
  if (profile) params.set("perfil", profile);
  return `/aula?${params}#${profile ? "perfil" : "directorio-lectores"}`;
}

export function BackToReaderDirectory({
  groups,
  space,
}: {
  groups: readonly { id: string }[];
  space: string;
}) {
  const filters = useDirectoryFilters(groups);
  return (
    <Link href={directoryHref(space, filters)} prefetch={false}>
      Volver al directorio de lectores
    </Link>
  );
}

export function ReaderDirectory({
  profiles,
  groups,
  space,
}: {
  profiles: Omit<LearningProfile, "syntheticDeclaredAt" | "guardianId">[];
  groups: Pick<LearningGroup, "id" | "name" | "course">[];
  space: string;
}) {
  const [query, setQuery] = useState("");
  const filters = useDirectoryFilters(groups);
  const { group, status } = filters;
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
                ? readingsForReview(p) > 0
                : p.assigned === 0))),
  );
  return (
    <div
      id="directorio-lectores"
      className={styles.readerDirectory}
      tabIndex={-1}
    >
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
          <select
            value={group}
            onChange={(event) =>
              updateDirectoryFilters({ grupo: event.target.value })
            }
          >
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
          <select
            value={status}
            onChange={(event) =>
              updateDirectoryFilters({ actividad: event.target.value })
            }
          >
            {activityOptions.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p role="status">
        {matches.length} de {profiles.length} perfiles visibles
      </p>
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
              <Link prefetch={false} href={directoryHref(space, filters, p.id)}>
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
            updateDirectoryFilters({ grupo: "", actividad: "" });
          }}
        >
          Quitar filtros y ver el directorio
        </button>
      )}
    </div>
  );
}
