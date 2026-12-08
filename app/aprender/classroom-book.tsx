"use client";

import {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { usePageAnimation } from "@/components/use-page-animation";
import { useReadingFont } from "@/components/use-reading-font";
import { useReadingSpacing } from "@/components/use-reading-spacing";
import { fontSteps } from "@/lib/reading";
import { readingStorageKey } from "@/lib/reading-storage";
import styles from "./classroom-book.module.css";

function subscribeToPageChanges(update: () => void) {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}

export function ClassroomBook({
  title,
  pages,
  children,
  resumeKey,
}: {
  title: string;
  pages: string[];
  children: ReactNode;
  resumeKey?: string;
}) {
  const [index, setIndex] = useState<number>();
  const [direction, setDirection] = useState<"next" | "previous">();
  const [size, changeSize] = useReadingFont();
  const [wideSpacing, changeSpacing] = useReadingSpacing();
  const [animate] = usePageAnimation();
  const sheet = useRef<HTMLDivElement>(null);
  const storageKey =
    resumeKey && /^[a-f0-9]{64}:[a-zA-Z0-9_-]{1,64}$/.test(resumeKey)
      ? readingStorageKey("lee-contigo-classroom-page-v1", resumeKey)
      : undefined;
  const readSavedIndex = useCallback(() => {
    if (!storageKey) return 0;
    try {
      const saved = Number(localStorage.getItem(storageKey));
      return Number.isSafeInteger(saved)
        ? Math.max(0, Math.min(saved, pages.length - 1))
        : 0;
    } catch {
      return 0;
    }
  }, [pages.length, storageKey]);
  const savedIndex = useSyncExternalStore(
    subscribeToPageChanges,
    readSavedIndex,
    () => 0,
  );
  const page = Math.min((index ?? savedIndex) + 1, pages.length);

  function turn(offset: number) {
    const next = page + offset;
    if (next < 1 || next > pages.length) return;
    setIndex(next - 1);
    if (storageKey) {
      try {
        if (next === 1) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, String(next - 1));
      } catch {
        // Turning pages stays available when storage is restricted.
      }
    }
    setDirection(offset > 0 ? "next" : "previous");
    sheet.current?.focus({ preventScroll: true });
    sheet.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  if (!page) return <p>Este libro aún no tiene páginas.</p>;

  return (
    <section className={styles.book} aria-label={`Libro de aula «${title}»`}>
      <div
        className={styles.toolbar}
        role="group"
        aria-label="Letra"
      >
        <button
          type="button"
          aria-label="Reducir tamaño de letra"
          disabled={size === 0}
          onClick={() => changeSize(size - 1)}
        >
          A−
        </button>
        <button
          type="button"
          aria-label="Aumentar tamaño de letra"
          disabled={size === fontSteps.length - 1}
          onClick={() => changeSize(size + 1)}
        >
          A+
        </button>
        <button
          type="button"
          aria-pressed={wideSpacing}
          onClick={() => changeSpacing(!wideSpacing)}
        >
          Letras más separadas
        </button>
      </div>

      <div
        className={styles.binding}
        ref={sheet}
        tabIndex={0}
        role="region"
        aria-label={`Página ${page} de ${pages.length}`}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || pages.length === 1)
            return;
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          turn(event.key === "ArrowRight" ? 1 : -1);
        }}
      >
        <div
          key={page}
          className={styles.sheet}
          data-turn={animate ? direction : undefined}
          style={
            {
              "--book-text-size": `${fontSteps[size].pixels}px`,
            } as CSSProperties
          }
        >
          <p className={styles.text}>{pages[page - 1]}</p>
        </div>
      </div>

      <div className={styles.controls}>
        <p className={styles.number} role="status">
          Página {page} de {pages.length}
        </p>
        <progress
          className={styles.progress}
          value={page}
          max={pages.length}
          aria-label="Progreso del libro"
        />
        {pages.length > 1 && (
          <div
            className={styles.navigation}
            role="group"
            aria-label="Pasar páginas"
          >
            <button
              className="button button-outline"
              type="button"
              disabled={page === 1}
              onClick={() => turn(-1)}
              aria-label="Página anterior"
            >
              <ArrowLeft size={18} aria-hidden="true" />
              Anterior
            </button>
            <button
              className="button"
              type="button"
              disabled={page === pages.length}
              onClick={() => turn(1)}
              aria-label="Página siguiente"
            >
              Siguiente
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {page === pages.length && children && (
        <div className={styles.finish}>{children}</div>
      )}
    </section>
  );
}
