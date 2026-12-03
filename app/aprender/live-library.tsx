"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import styles from "../aula/learning.module.css";

export function LiveLibrary({
  revision,
  children,
}: {
  revision: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    let controller: AbortController | undefined;
    const check = async () => {
      controller?.abort();
      if (document.visibilityState !== "visible") {
        setVisible(false);
        return;
      }
      const request = new AbortController();
      controller = request;
      const timeout = window.setTimeout(() => {
        if (controller === request) {
          request.abort();
          setVisible(false);
        }
      }, 7000);
      try {
        const response = await fetch("/aprender/vigencia", {
          cache: "no-store",
          signal: request.signal,
        });
        if (request.signal.aborted) return;
        if (!response.ok) {
          setVisible(false);
          if ([401, 403, 404].includes(response.status)) router.refresh();
          return;
        }
        const data = await response.json();
        if (request.signal.aborted) return;
        if (data.revision !== revision) {
          setVisible(false);
          router.refresh();
        } else setVisible(true);
      } catch {
        if (!request.signal.aborted) setVisible(false);
      } finally {
        window.clearTimeout(timeout);
      }
    };
    const offline = () => {
      controller?.abort();
      setVisible(false);
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, 15000);
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setVisible(false);
        void check();
      }
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("online", check);
    window.addEventListener("offline", offline);
    void check();
    return () => {
      controller?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", offline);
    };
  }, [router, revision]);
  return visible ? (
    <>{children}</>
  ) : (
    <section className={styles.card} role="status">
      <h2>Comprobando tus lecturas</h2>
      <p>Necesitas conexión para volver a abrir tus actividades.</p>
      <button
        type="button"
        className="button"
        onClick={() => window.location.reload()}
      >
        Volver a comprobar
      </button>
    </section>
  );
}
