"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookCheck,
  BookOpen,
  Compass,
  HeartHandshake,
  Leaf,
  Sparkles,
  Timer,
  Users,
} from "lucide-react";
import { storyCategories, type Level } from "@/lib/story-metadata";
import {
  latestCataloguePlace,
  type CatalogueStory,
} from "@/lib/story-catalogue";
import {
  readReadingPlaces,
  readingPlaceEvent,
  type ReadingPlace,
} from "@/lib/reading-place";
import type { ReadingDuration } from "@/lib/reading-duration";
import { abrirTutorial, debeMostrarse } from "@/lib/tutorial";
import { useReadingLevel } from "./use-reading-level";
import { StoryShelfRow, type StoryLocks } from "./story-shelf-row";
import { BotonTutorial } from "./tutorial";
import { BotonSonido } from "./boton-sonido";
import { LumaCompanion } from "./luma-companion";
import { StoryArt } from "./art";
import styles from "./library-gallery.module.css";

const categoryIcons = {
  amigos: Users,
  naturaleza: Leaf,
  aventuras: Compass,
};
const categoryIds = {
  amigos: "cuentos-amigos",
  naturaleza: "cuentos-naturaleza",
  aventuras: "cuentos-descubrimientos",
};

export function Library({
  initialLevel = "paso",
  experienceBar,
  readerLevel,
  lockedStories,
  readStories,
  catalogue: entries,
  adult = true,
  duration,
}: {
  initialLevel?: Level;
  experienceBar?: ReactNode;
  readerLevel: string;
  lockedStories?: StoryLocks;
  readStories?: ReadonlySet<string>;
  catalogue: CatalogueStory[];
  adult?: boolean;
  duration?: ReadingDuration;
}) {
  const [level] = useReadingLevel(initialLevel);
  const [places, setPlaces] = useState<ReadingPlace[]>([]);
  useEffect(() => {
    if (duration || !debeMostrarse()) return;
    const wait = window.setTimeout(() => {
      if (debeMostrarse() && !document.querySelector(".tutorial-capa"))
        abrirTutorial();
    }, 400);
    return () => window.clearTimeout(wait);
  }, [duration]);

  useEffect(() => {
    const update = () => setPlaces(readReadingPlaces());
    update();
    window.addEventListener(readingPlaceEvent, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(readingPlaceEvent, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  const catalogue = useRef<HTMLDivElement>(null);
  const [collection, setCollection] = useState("amigos");
  const shelf = entries.filter(
    (story) => !story.shelf || story.shelf === level,
  );
  const unread = shelf.filter((story) => !readStories?.has(story.id));
  const read = shelf.filter((story) => readStories?.has(story.id));
  const recent = latestCataloguePlace(entries, places, lockedStories);
  const recentStory = recent
    ? entries.find((story) => story.id === recent.id)
    : undefined;

  return (
    <div className="container kid-library child-library inicio-page">
      {duration ? (
        <header className={styles.timedChoice}>
          <Link href="/herramientas" className="back-link">
            <ArrowLeft size={18} aria-hidden="true" /> Herramientas de lectura
          </Link>
          <h1>Elige un cuento</h1>
          <p>
            Tienes {duration} minutos. El reloj empieza cuando abras el cuento.
          </p>
        </header>
      ) : (
        <>
          <header className="kid-hello home-welcome">
            <div className="home-welcome-copy">
              <h1>
                ¡Hola! <span aria-hidden="true">👋</span>
                <br className="kid-hello-break" />
                ¿Qué cuento leemos hoy?
              </h1>
              <div className="home-welcome-tools">
                <BotonTutorial variante="texto" />
                <BotonSonido />
              </div>
              <p>
                Explora una colección o vuelve a la historia que dejaste abierta.
              </p>
              <div className={styles.welcomeLinks}>
                <Link href="/aprender" className="inline-link">
                  {adult
                    ? "Entrar con mi código de lectura"
                    : "Volver a mis actividades"}{" "}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                {adult && (
                  <Link href="/acceso" className="inline-link">
                    Mi espacio <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
            <LumaCompanion />
          </header>

          <div
            className="home-destinations"
            role="group"
            aria-label="¿Qué quieres hacer?"
          >
            <Link
              className="home-destination"
              href={
                recent && recentStory
                  ? `/leer/${recent.id}?nivel=${recent.level}`
                  : "#cuentos"
              }
              data-tutorial="cuentos"
              aria-label={
                recentStory ? `Seguir leyendo ${recentStory.title}` : "Cuentos"
              }
              onNavigate={() => {
                if (!recentStory) catalogue.current?.focus({ preventScroll: true });
              }}
            >
              <BookOpen
                className="home-destination-icon"
                size={28}
                aria-hidden="true"
              />
              <span>
                <strong>{recentStory ? "Seguir leyendo" : "Cuentos"}</strong>
                <small>{recentStory?.title ?? "Elige una historia"}</small>
              </span>
              <ArrowRight size={22} aria-hidden="true" />
            </Link>
            <Link
              className="home-destination"
              href="/crear"
              aria-label="Crear"
              data-tutorial="crear"
            >
              <Sparkles
                className="home-destination-icon"
                size={28}
                aria-hidden="true"
              />
              <span>
                <strong>Crear</strong>
                <small>Imagina tu cuento</small>
              </span>
              <ArrowRight size={22} aria-hidden="true" />
            </Link>
            {adult ? (
              <Link
                className="home-destination"
                href="/acompanar"
                data-tutorial="acompanar"
                aria-label="Acompañar"
              >
                <HeartHandshake
                  className="home-destination-icon"
                  size={28}
                  aria-hidden="true"
                />
                <span>
                  <strong>Acompañar</strong>
                  <small>Lean en compañía</small>
                </span>
                <ArrowRight size={22} aria-hidden="true" />
              </Link>
            ) : (
              <Link className="home-destination" href="/aprender">
                <Compass
                  className="home-destination-icon"
                  size={28}
                  aria-hidden="true"
                />
                <span>
                  <strong>Mi camino</strong>
                  <small>Mis actividades y logros</small>
                </span>
                <ArrowRight size={22} aria-hidden="true" />
              </Link>
            )}
            <Link className="home-destination" href="/herramientas">
              <Timer
                className="home-destination-icon"
                size={28}
                aria-hidden="true"
              />
              <span>
                <strong>Herramientas</strong>
                <small>Tiempo y preguntas de lectura</small>
              </span>
              <ArrowRight size={22} aria-hidden="true" />
            </Link>
          </div>

          <details className={styles.trail}>
            <summary>
              <Compass aria-hidden="true" />
              <span>Mi recorrido de biblioteca</span>
              <span className={styles.readerLevel}>{readerLevel}</span>
            </summary>
            <p>
              {read.length
                ? `Terminaste ${read.length} ${read.length === 1 ? "cuento" : "cuentos"} de este estante.`
                : "Tu recorrido empieza cuando terminas tu primer cuento."}
            </p>
            <div className="home-experience-slot" data-slot="barra-xp">
              {experienceBar}
            </div>
          </details>
        </>
      )}

      <div
        ref={catalogue}
        id="cuentos"
        className="home-catalogue"
        tabIndex={-1}
      >
        <p
          id="library-level-feedback"
          className="library-level-feedback"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <BookOpen size={17} aria-hidden="true" />
          <span key={level}>
            {duration
              ? "Elige una colección y toca la portada que quieras leer."
              : level === "paso"
              ? "Escoge una portada y empezamos."
              : "Tú marcas el ritmo. Escoge una portada."}
          </span>
        </p>

        <div
          className={styles.collections}
          role="group"
          aria-label="Elegir una colección"
        >
          {storyCategories.map((category) => {
            const preview = entries.find(
              (item) => item.category === category.id,
            );
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={collection === category.id}
                onClick={() => setCollection(category.id)}
              >
                {preview && (
                  <span className={styles.thumb} aria-hidden="true">
                    <StoryArt variant={preview.art} />
                  </span>
                )}
                <strong>{category.title}</strong>
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={collection === "leidos"}
            onClick={() => setCollection("leidos")}
          >
            <BookCheck aria-hidden="true" />
            <strong>Ya los leíste</strong>
          </button>
        </div>
        <div className="story-shelves">
          {storyCategories.map((category, index) => {
            const Icon = categoryIcons[category.id];
            const books = (duration ? shelf : unread).filter(
              (story) => story.category === category.id,
            );
            // Aventuras keeps «Inventar mi cuento» even when all were read.
            if (category.id !== collection) return null;
            return books.length || (!duration && category.id === "aventuras") ? (
              <StoryShelfRow
                key={category.id}
                id={categoryIds[category.id]}
                title={category.title}
                icon={<Icon size={20} aria-hidden="true" />}
                priority={index === 0}
                level={level}
                books={books}
                lockedStories={lockedStories}
                includeCreateCard={!duration && category.id === "aventuras"}
                studentStudio={!adult}
                duration={duration}
              />
            ) : (
              <p key={category.id}>
                {duration
                  ? "Elige otra colección para encontrar un cuento."
                  : "Ya exploraste los cuentos de esta colección. Puedes abrirlos otra vez en «Ya los leíste»."}
              </p>
            );
          })}
          {collection === "leidos" &&
            (read.length ? (
              <StoryShelfRow
                id="cuentos-leidos"
                title="Ya los leíste"
                icon={<BookCheck size={20} aria-hidden="true" />}
                level={level}
                books={read}
                readMark
                duration={duration}
                lockedStories={duration ? lockedStories : undefined}
              />
            ) : (
              <p>
                Tus cuentos terminados aparecerán aquí. Escoge una portada de
                otra colección para empezar.
              </p>
            ))}
        </div>
      </div>
    </div>
  );
}
