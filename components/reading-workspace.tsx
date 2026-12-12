import type { ReactNode } from "react";


export function ReadingWorkspace({
  scope,

  children,
}: {
  scope: string;

  children: ReactNode;
}) {
  return (
    <div data-reading-workspace={scope}>
      {children}
    </div>
  );
}
