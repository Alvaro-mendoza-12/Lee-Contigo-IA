"use client";

import Image from "next/image";
import { BookOpen } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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

function subscribeToMotion(change: () => void) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener("change", change);
  document.addEventListener("visibilitychange", change);
  return () => {
    preference.removeEventListener("change", change);
    document.removeEventListener("visibilitychange", change);
  };
}

function motionAllowed() {
  return !document.hidden && !window.matchMedia(motionPreference).matches;
}

export function CoverCarousel() {
  const allowMotion = useSyncExternalStore(
    subscribeToMotion,
    motionAllowed,
    () => false,
  );
  const [current, setCurrent] = useState(0);
  const [firstSettled, setFirstSettled] = useState(false);
  const [paused, setPaused] = useState(false);
  const loaded = useRef(new Set<number>());

  useEffect(() => {
    if (!allowMotion || paused || !firstSettled) return;
    const timer = window.setInterval(() => {
      const available = illustrations.flatMap((_, index) =>
        loaded.current.has(index) ? [index] : [],
      );
      setCurrent(
        (previous) =>
          available.find((index) => index > previous) ??
          available[0] ??
          previous,
      );
    }, 2000);
    return () => window.clearInterval(timer);
  }, [allowMotion, firstSettled, paused]);

  return (
    <figure className={styles.book} aria-label="Historias ilustradas">
      <div className={styles.art}>
        {illustrations.map((item, index) => {
          const active = index === current;
          if (!active && !(allowMotion && firstSettled)) return null;
          return (
            <Image
              key={item.src.src}
              src={item.src}
              alt={active ? item.alt : ""}
              aria-hidden={!active}
              fill
              sizes="(max-width: 760px) 94vw, (max-width: 1536px) 52vw, 792px"
              preload={index === 0}
              loading={index === 0 ? undefined : "eager"}
              fetchPriority={index === 0 ? undefined : "low"}
              placeholder={index === 0 ? "blur" : undefined}
              className={active ? styles.current : undefined}
              onLoad={() => {
                loaded.current.add(index);
                if (index === 0) setFirstSettled(true);
              }}
              onError={() => {
                loaded.current.delete(index);
                if (index === 0) setFirstSettled(true);
              }}
            />
          );
        })}
      </div>
      <figcaption>
        <BookOpen size={17} aria-hidden="true" />
        {illustrations[current].title}
      </figcaption>
      {allowMotion && (
        <button
          type="button"
          className={styles.pauseSurface}
          aria-label={
            paused ? "Reanudar ilustraciones" : "Pausar ilustraciones"
          }
          onClick={() => setPaused((value) => !value)}
        >
          <span>
            {paused ? "Reanudar ilustraciones" : "Pausar ilustraciones"}
          </span>
        </button>
      )}
    </figure>
  );
}
