"use client";
import { useEffect } from "react";

/** Makes LeeContigo installable and shows a friendly page without connection. */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    // Development reloads code constantly; only real builds register the worker.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator))
      return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // Reading works the same without the worker.
      });
  }, []);
  return null;
}
