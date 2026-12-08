"use client";

import { SiteRecovery } from "@/components/site-recovery";

// Replaces the root layout when it fails, so it brings its own document.
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="es">
      <body style={{ margin: 0, background: "#fff8e7" }}>
        <title>Página temporalmente indisponible · LeeContigo</title>
        <main>
          <SiteRecovery retry={retry} digest={error.digest} />
        </main>
      </body>
    </html>
  );
}
