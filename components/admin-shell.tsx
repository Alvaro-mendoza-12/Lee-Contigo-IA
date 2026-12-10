import { Suspense, type ReactNode } from "react";
import { listAdultWorkspaces } from "@/lib/workspace-client";
import { AdminSidebar, OperationsSidebar } from "./admin-sidebar";
import styles from "./admin-shell.module.css";

/**
 * Shared frame for the adult administration area (/panel and /aula): a
 * vertical menu on the left and one section at a time on the right.
 */
export async function AdminShell({ children }: { children: ReactNode }) {
  const { workspaces } = await listAdultWorkspaces();
  return (
    <AdminFrame navigation={<AdminSidebar workspaces={workspaces} />}>
      {children}
    </AdminFrame>
  );
}

export function OperationsShell({ children }: { children: ReactNode }) {
  return <AdminFrame navigation={<OperationsSidebar />}>{children}</AdminFrame>;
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
