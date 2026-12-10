"use client";

import Image from "next/image";
import { BookOpen, Pause, Play } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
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

const rotationInterval = 2000;

export function PresentationHero({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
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
  }, [paused]);

  return (
    <header className={styles.hero}>
      {children}
      <div className={styles.illustrationPanel}>
        <figure
          className={styles.book}
          id="ilustraciones-portada"
          aria-label="Historias ilustradas"
        >
          <div className={styles.art}>
            {illustrations.map((item, index) => {
              const active = index === current;
              return (
                <Image
                  key={item.src.src}
                  src={item.src}
                  alt={active ? item.alt : ""}
                  aria-hidden={!active}
                  fill
                  sizes="(max-width: 760px) 92vw, (max-width: 1450px) 49vw, 700px"
                  loading="eager"
                  fetchPriority={index === 0 ? "high" : undefined}
                  placeholder="blur"
                  className={active ? styles.current : undefined}
                />
              );
            })}
          </div>
          <figcaption>
            <BookOpen size={17} aria-hidden="true" />
            <span>{illustrations[current].title}</span>
          </figcaption>
        </figure>
        <button
          className={styles.motionControl}
          type="button"
          aria-controls="ilustraciones-portada"
          aria-label={
            paused ? "Reanudar ilustraciones" : "Pausar ilustraciones"
          }
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? (
            <Play size={15} aria-hidden="true" />
          ) : (
            <Pause size={15} aria-hidden="true" />
          )}
          {paused ? "Reanudar" : "Pausar"}
        </button>
      </div>
    </header>
  );
}
