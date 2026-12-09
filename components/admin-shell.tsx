import { Suspense, type ReactNode } from "react";
import { AdminSidebar } from "./admin-sidebar";
import styles from "./admin-shell.module.css";

/**
 * Shared frame for the adult administration area (/panel and /aula): a
 * vertical menu on the left and one section at a time on the right.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <Suspense>
        <AdminSidebar />
      </Suspense>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
