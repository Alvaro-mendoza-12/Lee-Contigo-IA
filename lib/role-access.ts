type AccessSpace = {
  id: string;
  name: string;
  kind: "family" | "school";
  personal?: boolean;
  role: "guardian" | "teacher" | "owner";
  status: "active" | "inactive" | "suspended";
};
type Destination = {
  href: string;
  title: string;
  role: string;
  status: string;
  workspaceId?: string;
};

export function roleDestinations(data: {
  operator: boolean;
  workspaces: AccessSpace[];
}): Destination[] {
  const spaces = data.workspaces.map((space) => {
    const family = space.kind === "family";
    const institutional = space.role === "owner" && !family;
    const active = space.status === "active";
    const panel = active && !institutional ? "/aula" : "/panel";
    return {
      href: panel + "?espacio=" + encodeURIComponent(space.id),
      workspaceId: space.id,
      title: space.name,
      role: space.personal
        ? "Espacio personal"
        : family
          ? "Panel familiar"
          : institutional
            ? "Administración del colegio"
            : "Panel docente",
      status: active
        ? "Licencia vigente"
        : space.status === "suspended"
          ? "Espacio suspendido"
          : "Sin licencia vigente",
    };
  });
  return data.operator
    ? [
        {
          href: "/operacion",
          title: "Operaciones de LeeContigo",
          role: "Superadministración",
          status: "Acceso designado",
        },
        ...spaces,
      ]
    : spaces;
}
