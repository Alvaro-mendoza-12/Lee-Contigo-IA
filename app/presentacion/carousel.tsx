"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { BookOpen, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import styles from "./presentacion.module.css";

const art = [
  {
    src: "/images/semilla-ventana.png",
    title: "La semilla viajera",
    alt: "Una semilla brota junto a una ventana iluminada.",
  },
  {
    src: "/images/bosque-luciernaga.png",
    title: "Una luz en el bosque",
    alt: "Una luciérnaga ilumina un rincón del bosque.",
  },
  {
    src: "/images/portada-lectura-compartida.webp",
    title: "Una historia compartida",
    alt: "Dos niños exploran juntos un libro ilustrado en la biblioteca.",
  },
];

export function CoverCarousel() {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPlaying(!preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (!playing || hover || hidden) return;
    const timer = setTimeout(
      () => setCurrent((i) => (i + 1) % art.length),
      2000,
    );
    return () => clearTimeout(timer);
  }, [current, playing, hover, hidden]);

  function choose(delta: number) {
    setPlaying(false);
    setCurrent((i) => (i + art.length + delta) % art.length);
  }

  return (
    <figure
      className={styles.book}
      aria-label="Historias ilustradas"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      {art.map((item, i) => (
        <Image
          key={item.src}
          src={item.src}
          alt={i === current ? item.alt : ""}
          aria-hidden={i !== current}
          fill
          sizes="(max-width: 760px) 100vw, 48vw"
          preload={i === 0}
          className={i === current ? styles.current : undefined}
        />
      ))}
      <figcaption>
        <BookOpen size={18} aria-hidden="true" />
        <span>
          LeeContigo <strong>{art[current].title}</strong>
        </span>
      </figcaption>
      <div className={styles.carouselControls}>
        <button
          type="button"
          onClick={() => choose(-1)}
          aria-label="Imagen anterior"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => setPlaying((v) => !v)}
          aria-label={playing ? "Pausar carrusel" : "Reproducir carrusel"}
        >
          {playing ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <button
          type="button"
          onClick={() => choose(1)}
          aria-label="Imagen siguiente"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </figure>
  );
}
