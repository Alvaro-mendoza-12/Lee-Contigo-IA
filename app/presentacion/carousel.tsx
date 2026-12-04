"use client";

import Image from "next/image";
import { BookOpen } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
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
    position: "52% 54%",
  },
  {
    src: bosque,
    title: "Una luz en el bosque",
    alt: "Una luciérnaga ilumina el arroyo entre los árboles.",
    position: "57% 51%",
  },
  {
    src: lectores,
    title: "Una historia compartida",
    alt: "Dos niños leen un libro ilustrado junto a una ventana.",
    position: "50% 43%",
  },
  {
    src: cometa,
    title: "La cometa que aprendió a volar",
    alt: "Un conejo y una ardilla sostienen una cometa azul en el prado.",
    position: "50% 51%",
  },
  {
    src: faro,
    title: "El camino al faro",
    alt: "Una tortuga y una gaviota contemplan el faro al atardecer.",
    position: "50% 5%",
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
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(() => new Set());
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const next = (current + 1) % illustrations.length;
  const ready = loaded.has(current) && loaded.has(next);

  useEffect(() => {
    if (!allowMotion || paused || hovered || !ready) return;
    const timer = window.setTimeout(() => setCurrent(next), 2000);
    return () => window.clearTimeout(timer);
  }, [allowMotion, paused, hovered, ready, next]);

  return (
    <figure
      className={styles.book}
      aria-label="Historias ilustradas"
      onPointerEnter={(event) => setHovered(event.pointerType === "mouse")}
      onPointerLeave={() => setHovered(false)}
    >
      {illustrations.map((item, index) => {
        const active = index === current;
        const prepareNext =
          allowMotion && !paused && loaded.has(current) && index === next;
        if (!active && !loaded.has(index) && !prepareNext) return null;
        return (
          <Image
            key={item.src.src}
            src={item.src}
            alt={active ? item.alt : ""}
            aria-hidden={!active}
            fill
            sizes="(max-width: 760px) 95vw, (max-width: 1180px) 46vw, 525px"
            preload={index === 0}
            loading={index === 0 ? undefined : "eager"}
            placeholder="blur"
            className={active ? styles.current : undefined}
            style={{ objectPosition: item.position }}
            onLoad={() =>
              setLoaded((previous) =>
                previous.has(index) ? previous : new Set([...previous, index]),
              )
            }
          />
        );
      })}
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
          onClick={() => setPaused(!paused)}
        >
          <span>
            {paused ? "Reanudar ilustraciones" : "Pausar ilustraciones"}
          </span>
        </button>
      )}
    </figure>
  );
}
