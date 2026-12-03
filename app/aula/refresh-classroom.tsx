"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

export function RefreshClassroom() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const onRestore = (event: PageTransitionEvent) => {
      if (event.persisted) router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onRestore);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onRestore);
    };
  }, [router]);
  return (
    <button
      type="button"
      className="button"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? "Actualizando…" : "Actualizar avance y permisos"}
    </button>
  );
}
