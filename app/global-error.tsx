"use client";

import { SiteRecovery } from "@/components/site-recovery";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="es">
      <body>
        <title>Página temporalmente indisponible · LeeContigo</title>
        <main>
          <SiteRecovery retry={retry} />
        </main>
      </body>
    </html>
  );
}
