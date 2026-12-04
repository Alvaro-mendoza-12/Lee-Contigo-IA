"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Star } from "lucide-react";
import styles from "./reader-companion.module.css";

const frames = "/characters/luma/pase-lector-24.webp";
type Motion = "pending" | "playing" | "finished" | "still";

export function ReaderCompanion() {
  const scene = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState<Motion>("pending");

  useEffect(() => {
    if (!scene.current) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let mounted = true;
    let started = false;
    let sheet: HTMLImageElement | undefined;

    function check() {
      if (preference.matches) {
        setMotion("still");
        return;
      }
      if (started || !visible || document.hidden || sheet) return;
      sheet = new Image();
      sheet.src = frames;
      void sheet
        .decode()
        .then(() => {
          if (!mounted) return;
          if (preference.matches || !visible || document.hidden) {
            sheet = undefined;
            return;
          }
          started = true;
          setMotion("playing");
        })
        .catch(() => {
          if (mounted) setMotion("still");
        });
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      check();
    });
    observer.observe(scene.current);
    preference.addEventListener("change", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      mounted = false;
      observer.disconnect();
      preference.removeEventListener("change", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  return (
    <div
      ref={scene}
      className={styles.scene}
      role="img"
      aria-label="Luma saluda junto a un pase de lectura bajo las estrellas."
      data-reader-companion=""
      data-motion={motion}
    >
      <span className={styles.moon} aria-hidden="true" />
      <span className={styles.trail} aria-hidden="true" />
      <span className={styles.stars} aria-hidden="true">
        ✦
      </span>
      <span className={styles.hills} aria-hidden="true" />
      <span className={styles.ticket} aria-hidden="true">
        <BookOpen className={styles.book} />
        <span className={styles.stub}>
          <Star />
        </span>
      </span>
      <span className={styles.flight} aria-hidden="true">
        <span
          className={styles.sprite}
          onAnimationEnd={() => setMotion("finished")}
        />
      </span>
    </div>
  );
}
