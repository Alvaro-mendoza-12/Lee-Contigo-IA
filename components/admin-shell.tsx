import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { adminMenuCookie, compactMenuValue } from "@/lib/admin-menu-preference";
import { listAdultWorkspaces } from "@/lib/workspace-client";
import { AdminSidebar, OperationsSidebar } from "./admin-sidebar";
import styles from "./admin-shell.module.css";

export async function AdminShell({ children }: { children: ReactNode }) {
  const [{ workspaces }, initialCompact] = await Promise.all([
    listAdultWorkspaces(),
    readMenuPreference(),
  ]);
  return (
    <AdminFrame
      navigation={
        <AdminSidebar workspaces={workspaces} initialCompact={initialCompact} />
      }
    >
      {children}
    </AdminFrame>
  );
}

export async function OperationsShell({ children }: { children: ReactNode }) {
  return (
    <AdminFrame
      navigation={
        <OperationsSidebar initialCompact={await readMenuPreference()} />
      }
    >
      {children}
    </AdminFrame>
  );
}

async function readMenuPreference() {
  return (await cookies()).get(adminMenuCookie)?.value === compactMenuValue;
}

function AdminFrame({
  children,
  navigation,
}: {
  children: ReactNode;
  navigation: ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <Suspense>{navigation}</Suspense>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
