"use client";

import Image from "next/image";
import { BookOpen } from "lucide-react";
import {
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import lectores from "./ilustraciones/lectores.webp";
import semilla from "./ilustraciones/semilla.webp";
import bosque from "./ilustraciones/bosque.webp";
import cometa from "./ilustraciones/cometa.webp";
import faro from "./ilustraciones/faro.webp";
import styles from "./presentacion.module.css";

const illustrations = [
  {
    src: semilla,
    title: "La semilla viajera",
    alt: "Una semilla brota en una maceta junto a la ventana.",
  },
  {
    src: bosque,
    title: "Una luz en el bosque",
    alt: "Una luciérnaga ilumina el arroyo entre los árboles.",
  },
  {
    src: lectores,
    title: "Una historia compartida",
    alt: "Dos niños leen un libro ilustrado junto a una ventana.",
  },
  {
    src: cometa,
    title: "La cometa que aprendió a volar",
    alt: "Un conejo y una ardilla sostienen una cometa azul en el prado.",
  },
  {
    src: faro,
    title: "El camino al faro",
    alt: "Una tortuga y una gaviota contemplan el faro al atardecer.",
  },
];

const motionPreference = "(prefers-reduced-motion: reduce)";
const rotationInterval = 2000;

function subscribeToMotion(change: () => void) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener("change", change);
  return () => preference.removeEventListener("change", change);
}

function motionAllowed() {
  return !window.matchMedia(motionPreference).matches;
}

export function PresentationHero({ children }: { children: ReactNode }) {
  const allowMotion = useSyncExternalStore(
    subscribeToMotion,
    motionAllowed,
    () => false,
  );
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!allowMotion || paused) return;
    let timer: number | undefined;

    function updateTimer() {
      window.clearInterval(timer);
      if (document.hidden) return;
      timer = window.setInterval(() => {
        setCurrent((previous) => (previous + 1) % illustrations.length);
      }, rotationInterval);
    }

    updateTimer();
    document.addEventListener("visibilitychange", updateTimer);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateTimer);
    };
  }, [allowMotion, paused]);

  const activeIndex = allowMotion ? current : 0;

  return (
    <>
      <header className={styles.hero}>
        {children}
        <figure
          className={styles.book}
          id="ilustraciones-portada"
          aria-label="Historias ilustradas"
        >
          <div className={styles.art}>
            {(allowMotion ? illustrations : illustrations.slice(0, 1)).map(
              (item, index) => {
                const active = index === activeIndex;
                return (
                  <Image
                    key={item.src.src}
                    src={item.src}
                    alt={active ? item.alt : ""}
                    aria-hidden={!active}
                    fill
                    sizes="(max-width: 760px) 94vw, (max-width: 1536px) 52vw, 792px"
                    loading="eager"
                    fetchPriority={index === 0 ? "high" : undefined}
                    placeholder="blur"
                    className={active ? styles.current : undefined}
                  />
                );
              },
            )}
          </div>
          <figcaption>
            <BookOpen size={17} aria-hidden="true" />
            <span>{illustrations[activeIndex].title}</span>
          </figcaption>
        </figure>
      </header>
      <div className={styles.motionControls}>
        {allowMotion && (
          <button
            type="button"
            aria-controls="ilustraciones-portada"
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? "Reanudar ilustraciones" : "Pausar ilustraciones"}
          </button>
        )}
      </div>
    </>
  );
}
