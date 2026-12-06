"use client";
import { createContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import styles from "../aula/learning.module.css";

type AnswerDraft = { task: string; revision: number; choice: number };
export const AnswerDraftContext = createContext<{
  draft: AnswerDraft | null;
  saveDraft: (draft: AnswerDraft) => void;
}>({ draft: null, saveDraft: () => {} });

type CheckStatus = "ready" | "checking" | "retry" | "updating";

export function LiveLibrary({
  revision,
  children,
}: {
  revision: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<CheckStatus>("ready");
  const [retry, setRetry] = useState(0);
  const [draft, saveDraft] = useState<AnswerDraft | null>(null);
  useEffect(() => {
    let controller: AbortController | undefined;
    const check = async () => {
      controller?.abort();
      if (document.visibilityState !== "visible") {
        setStatus("checking");
        return;
      }
      const request = new AbortController();
      controller = request;
      const timeout = window.setTimeout(() => {
        if (controller === request) {
          request.abort();
          setStatus("retry");
        }
      }, 7000);
      try {
        const response = await fetch("/aprender/vigencia", {
          cache: "no-store",
          signal: request.signal,
        });
        if (request.signal.aborted) return;
        if (!response.ok) {
          if ([401, 403, 404].includes(response.status)) {
            saveDraft(null);
            setStatus("updating");
            router.refresh();
          } else setStatus("retry");
          return;
        }
        const data = await response.json();
        if (request.signal.aborted) return;
        if (data.revision !== revision) {
          setStatus("updating");
          router.refresh();
        } else setStatus("ready");
      } catch {
        if (!request.signal.aborted) setStatus("retry");
      } finally {
        window.clearTimeout(timeout);
      }
    };
    const offline = () => {
      controller?.abort();
      setStatus("retry");
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, 15000);
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setStatus("checking");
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
  }, [router, revision, retry]);
  return status === "ready" ? (
    <AnswerDraftContext.Provider value={{ draft, saveDraft }}>
      {children}
    </AnswerDraftContext.Provider>
  ) : (
    <section className={styles.card} role="status">
      <h2>
        {status === "retry"
          ? "Se interrumpió la conexión"
          : "Comprobando tus lecturas"}
      </h2>
      <p>
        {status === "updating"
          ? "Estamos actualizando las actividades disponibles."
          : status === "retry"
            ? "Cuando vuelva la conexión, podrás continuar aquí."
            : "Estamos verificando tu acceso al aula."}
      </p>
      {status === "retry" && (
        <button
          type="button"
          className="button"
          onClick={() => {
            setStatus("checking");
            setRetry((attempt) => attempt + 1);
          }}
        >
          Volver a comprobar
        </button>
      )}
    </section>
  );
}
