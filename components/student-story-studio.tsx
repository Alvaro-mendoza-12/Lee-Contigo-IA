"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Check, Pencil, WandSparkles } from "lucide-react";
import type { StoryArtVariant } from "@/lib/story-metadata";
import { StoryArt } from "./art";
import css from "./story-workbench.module.css";

type Card = { name: string; art: StoryArtVariant; text: string };
const scenes: { label: string; question: string; cards: Card[] }[] = [
  {
    label: "Inicio",
    question: "¿Quién encontró el mapa?",
    cards: [
      {
        name: "La tortuga",
        art: "lighthouse",
        text: "Una tortuga encontró un mapa plegado en la orilla. En el centro había una estrella azul.",
      },
      {
        name: "La luciérnaga",
        art: "night",
        text: "Una luciérnaga iluminó un papel entre las hojas. Era un mapa con una estrella azul.",
      },
      {
        name: "La nube",
        art: "cloud",
        text: "Una nube descubrió un mapa dibujado en la arena. Una estrella azul señalaba un lugar.",
      },
    ],
  },
  {
    label: "Nudo",
    question: "¿Qué cambió en el camino?",
    cards: [
      {
        name: "El puente",
        art: "bridge",
        text: "El sendero llegaba hasta un puente de ramas. Para cruzar, había que seguir las marcas azules.",
      },
      {
        name: "Las huellas",
        art: "tracks",
        text: "Las marcas del mapa desaparecieron bajo la lluvia. Unas huellas nuevas señalaban otro camino.",
      },
      {
        name: "La carta",
        art: "mail",
        text: "Junto al camino había una carta. Su dibujo enseñaba cómo llegar a la estrella por un sendero distinto.",
      },
    ],
  },
  {
    label: "Desenlace",
    question: "¿Qué había junto a la estrella?",
    cards: [
      {
        name: "Un jardín",
        art: "seed",
        text: "Al final apareció un jardín lleno de brotes. La estrella marcaba el lugar donde plantar una semilla más.",
      },
      {
        name: "Una canción",
        art: "drum",
        text: "Al final sonó un tambor. La estrella reunía a quienes querían compartir una canción.",
      },
      {
        name: "Una cometa",
        art: "kite",
        text: "Al final esperaba una cometa azul. Cuando levantó el vuelo, todos pudieron ver la estrella desde lejos.",
      },
    ],
  },
];
const lifetime = 7 * 86400000;
export function StudentStoryStudio({ scope }: { scope: string }) {
  const [picks, setPicks] = useState<(number | null)[]>([null, null, null]),
    [step, setStep] = useState(0),
    [book, setBook] = useState(false),
    [page, setPage] = useState(0);
  const [saved, setSaved] = useState(false),
    [ready, setReady] = useState(false),
    [message, setMessage] = useState(""),
    [removing, setRemoving] = useState(false);
  const [expired, setExpired] = useState(false);
  const key = "lee-contigo-mi-historia:" + scope;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const data = JSON.parse(raw);
          if (
            Array.isArray(data.picks) &&
            data.picks.length === 3 &&
            data.picks.every(
              (n: unknown) =>
                Number.isInteger(n) && Number(n) >= 0 && Number(n) < 3,
            ) &&
            Number.isFinite(data.until) &&
            data.until > Date.now() &&
            data.until <= Date.now() + lifetime + 60000
          ) {
            setPicks(data.picks);
            setSaved(true);
            setBook(true);
          } else if (
            data.expired === true ||
            (Number.isFinite(data.until) && data.until <= Date.now())
          ) {
            setExpired(true);
            if (data.expired !== true)
              localStorage.setItem(key, JSON.stringify({ expired: true }));
          } else localStorage.removeItem(key);
        }
      } catch {
        /* El taller también funciona en memoria. */
      }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [key]);
  const complete = picks.every((n) => n !== null);
  function choose(n: number) {
    setPicks((current) => current.map((old, i) => (i === step ? n : old)));
    setMessage("");
  }
  function save() {
    if (!complete) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ picks, until: Date.now() + lifetime }),
      );
      setSaved(true);
      setExpired(false);
      setMessage(
        "Guardaste tu libro en este perfil y dispositivo durante 7 días.",
      );
    } catch {
      setMessage(
        "Puedes leerlo aquí. El dispositivo no ha permitido guardarlo.",
      );
    }
  }
  function remove() {
    try {
      localStorage.removeItem(key);
    } catch {
      setMessage(
        "No se pudo borrar el libro del dispositivo. Inténtalo otra vez.",
      );
      setRemoving(false);
      return;
    }
    setPicks([null, null, null]);
    setBook(false);
    setSaved(false);
    setExpired(false);
    setRemoving(false);
    setStep(0);
    setPage(0);
    setMessage("Borraste el libro guardado.");
  }
  const count = picks.filter((n) => n !== null).length;
  const current = scenes[book ? page : step],
    picked = picks[book ? page : step],
    card = picked === null ? null : current.cards[picked];
  return (
    <article className={css.studio}>
      <nav>
        <Link href="/aprender">← Mi espacio de lectura</Link>
        <Link href="/biblioteca">Biblioteca</Link>
      </nav>
      <header>
        <Pencil aria-hidden="true" />
        <h1>Mi taller de historias</h1>
        <p>
          Escoge tres escenas ilustradas y conviértelas en un cuento que puedas
          leer.
        </p>
        {expired && (
          <p role="status">
            Tu libro anterior cumplió sus 7 días de guardado. Puedes crear otro
            aquí.
          </p>
        )}
      </header>
      <section className={css.workbench}>
        <div className={css.heading}>
          {book ? (
            <BookOpen aria-hidden="true" />
          ) : (
            <WandSparkles aria-hidden="true" />
          )}
          <h2>{book ? "El mapa de la estrella azul" : "Construye tu libro"}</h2>
        </div>
        {book && card ? (
          <>
            <p aria-live="polite">
              Escena {page + 1} de 3 · {current.label}
            </p>
            <div className={css.bookPage}>
              <div aria-hidden="true">
                <StoryArt variant={card.art} />
              </div>
              <p>{card.text}</p>
            </div>
            <div className={css.tabs}>
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Página anterior
              </button>
              <button
                type="button"
                disabled={page === 2}
                onClick={() => setPage(page + 1)}
              >
                Página siguiente
              </button>
            </div>
            {page === 2 && (
              <p>
                <strong>¡Llegaste al final de tu cuento!</strong>{" "}
                {saved
                  ? "Puedes volver a leerlo desde tu taller."
                  : "Guárdalo para volver a leerlo en este navegador durante 7 días."}{" "}
                <strong>¿Qué cambió entre el inicio y el final?</strong>{" "}
                Cuéntalo a tu manera.
              </p>
            )}
            <div className={css.tabs}>
              <button
                type="button"
                onClick={() => {
                  setBook(false);
                  setStep(page);
                }}
              >
                Editar mi cuento
              </button>
              <button type="button" onClick={save}>
                Guardar mi libro
              </button>
            </div>
          </>
        ) : (
          <>
            <div
              className={css.tabs}
              role="group"
              aria-label="Escenas de mi libro"
            >
              {scenes.map((s, i) => (
                <button
                  type="button"
                  key={s.label}
                  aria-pressed={step === i}
                  disabled={!ready}
                  onClick={() => setStep(i)}
                >
                  {s.label}
                  {picks[i] !== null && <Check size={15} aria-hidden="true" />}
                </button>
              ))}
            </div>
            <p className={css.question}>{current.question}</p>
            <div className={css.choices}>
              {current.cards.map((c, i) => (
                <button
                  type="button"
                  disabled={!ready}
                  key={c.name}
                  aria-pressed={picked === i}
                  onClick={() => choose(i)}
                >
                  <span className={css.art} aria-hidden="true">
                    <StoryArt variant={c.art} />
                  </span>
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
            <div className={css.preview}>
              <p aria-live="polite">
                {card?.text ?? "Elige una ilustración para esta escena."}
              </p>
            </div>
            <p>{count} de 3 escenas elegidas.</p>
            <div className={css.tabs}>
              {step < 2 && (
                <button
                  type="button"
                  disabled={!card}
                  onClick={() => setStep(step + 1)}
                >
                  Elegir la siguiente escena
                </button>
              )}
              <button
                disabled={!complete}
                type="button"
                onClick={() => {
                  setPage(0);
                  setBook(true);
                }}
              >
                Leer mi libro
              </button>
            </div>
          </>
        )}
        <p role="status">{message}</p>
      </section>
      {saved && (
        <details
          open={removing}
          onToggle={(e) => setRemoving(e.currentTarget.open)}
        >
          <summary>Borrar mi libro guardado</summary>
          <p>Se borrará el cuento de este perfil en este dispositivo.</p>
          <button type="button" className="button" onClick={remove}>
            Confirmar borrado
          </button>
        </details>
      )}
    </article>
  );
}
