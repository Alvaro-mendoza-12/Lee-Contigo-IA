import { adultServiceRequest } from "@/lib/workspace-client";
import {
  allowsReaderProcessing,
  readingGroupProgress,
  stages,
  type Dashboard,
  type TaskResult,
} from "@/lib/learning";

function cell(value: unknown) {
  const plain = String(value ?? "");
  const safe =
    /^[\s\uFEFF]*[=+@-]/u.test(plain) || /^[\t\r\n]/.test(plain)
      ? "'" + plain
      : plain;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const workspaceId = query.get("espacio");
  const profileId = query.get("perfil");
  const groupId = query.get("grupo");
  const scope = { workspaceId };
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  if (profileId && groupId)
    return new Response("Elige un grupo o un lector.", {
      status: 400,
      headers,
    });
  const dashboard = await adultServiceRequest("learning", {
    operation: "dashboard",
    input: scope,
  });
  if (!dashboard.ok)
    return new Response("No se pudo abrir el informe.", {
      status: dashboard.status,
      headers,
    });
  const { kind, profiles, groups }: Dashboard = await dashboard.json();
  const rows: (string | number)[][] = [];
  if (groupId) {
    const group =
      kind === "school" && groups.find((item) => item.id === groupId);
    if (!group)
      return new Response("Grupo no disponible.", { status: 404, headers });
    const progress = readingGroupProgress(profiles, group.id);
    rows.push(
      [
        "Grupo",
        "Curso",
        "Lectores habilitados",
        "Actividades asignadas",
        "Terminadas",
        "Pendientes",
        "Para conversar",
      ],
      [
        group.name,
        group.course,
        progress.readers,
        progress.assigned,
        progress.finished,
        progress.assigned - progress.finished,
        progress.review,
      ],
    );
  } else if (profileId) {
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile)
      return new Response("Perfil no disponible.", { status: 404, headers });
    const detail = await adultServiceRequest("learning", {
      operation: "report",
      input: { ...scope, profileId },
    });
    if (!detail.ok)
      return new Response("Informe no disponible.", {
        status: detail.status,
        headers,
      });
    const { tasks }: { tasks: TaskResult[] } = await detail.json();
    rows.push([
      "Alias",
      "Actividad",
      "Etapa del material",
      "Intentos",
      "Resultado",
      "Finalización UTC",
    ]);
    for (const t of tasks)
      rows.push([
        profile.alias,
        t.title,
        stages[t.level].name,
        t.attempts,
        t.completedAt
          ? t.format === "book"
            ? "Libro terminado"
            : t.understood
              ? "Resuelta"
              : "Para conversar"
          : "En curso",
        t.completedAt ? new Date(t.completedAt).toISOString() : "",
      ]);
  } else {
    rows.push([
      "Alias",
      "Grupo",
      "Etapa actual",
      "Estado del perfil",
      "Actividades asignadas",
      "Terminadas",
      "Resueltas",
    ]);
    const names = new Map(groups.map((g) => [g.id, g.name]));
    for (const p of profiles.filter(
      (profile) =>
        !(profile.parentConsent || profile.schoolReader) ||
        allowsReaderProcessing(profile),
    ))
      rows.push([
        p.alias,
        names.get(p.groupId ?? "") ?? "",
        stages[p.level].name,
        p.archived ? "Archivado" : "Activo",
        p.assigned,
        p.finished,
        p.understood,
      ]);
  }
  return new Response(
    "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n",
    {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${groupId ? "informe-grupo.csv" : "informe-lectura.csv"}"`,
      },
    },
  );
}
