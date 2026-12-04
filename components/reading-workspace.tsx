import type { ReactNode } from "react";

/** Supplied only by a server page after checking the current reader or adult. */
export function ReadingWorkspace({
  scope,
  kind,
  children,
}: {
  scope: string;
  kind?: "adult" | "student";
  children: ReactNode;
}) {
  return (
    <div data-reading-workspace={scope} data-reading-kind={kind}>
      {children}
    </div>
  );
}
