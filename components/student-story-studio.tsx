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
type SavedBook = { picks: number[]; until: number; page: number };
type Draft = {
  picks: (number | null)[];
  until: number;
  step: number;
  page: number | null;
};
type Progress = {
  book: SavedBook | null;
  draft: Draft | null;
  expired: boolean;
};
const emptyPicks = [null, null, null];
const emptyProgress: Progress = { book: null, draft: null, expired: false };

function storyExpiry() {
  return Date.now() + lifetime;
}

function isSceneIndex(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < scenes.length
  );
}

function isCurrent(until: unknown, now: number): until is number {
  return (
    typeof until === "number" && until > now && until <= now + lifetime + 60000
  );
}

function readProgress(key: string): Progress {
  let progress = emptyProgress;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return progress;
    const stored = JSON.parse(raw);
    if (!stored || typeof stored !== "object") return progress;
    const now = Date.now();
    const book = "book" in stored ? stored.book : stored;
    const draft = stored.draft;
    progress = {
      book:
        isCurrent(book?.until, now) &&
        Array.isArray(book.picks) &&
        book.picks.length === scenes.length &&
        book.picks.every(isSceneIndex)
          ? {
              picks: book.picks,
              until: book.until,
              page: isSceneIndex(book.page) ? book.page : 0,
            }
          : null,
      draft:
        isCurrent(draft?.until, now) &&
        Array.isArray(draft.picks) &&
        draft.picks.length === scenes.length &&
        draft.picks.every(
          (pick: unknown) => pick === null || isSceneIndex(pick),
        ) &&
        isSceneIndex(draft.step)
          ? {
              picks: draft.picks,
              until: draft.until,
              step: draft.step,
              page:
                isSceneIndex(draft.page) && draft.picks.every(isSceneIndex)
                  ? draft.page
                  : null,
            }
          : null,
      expired:
        stored.expired === true ||
        (Number.isFinite(book?.until) && book.until <= now),
    };
    if ((book && !progress.book) || (draft && !progress.draft)) {
      localStorage.setItem(key, JSON.stringify(progress));
    }
  } catch {
    // El taller sigue disponible en memoria cuando el guardado no está disponible.
  }
  return progress;
}

export function StudentStoryStudio({ scope }: { scope: string }) {
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [readingSaved, setReadingSaved] = useState(false);
  const [startStep, setStartStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const key = "lee-contigo-mi-historia:" + scope;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const stored = readProgress(key);
      setProgress(stored);
      setReadingSaved(Boolean(stored.book && !stored.draft));
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [key]);

  const { book: savedBook, draft, expired } = progress;
  const saved = readingSaved ? savedBook : null;
  const picks = saved?.picks ?? draft?.picks ?? emptyPicks;
  const step = draft?.step ?? startStep;
  const readingPage = saved?.page ?? draft?.page ?? null;
  const page = readingPage ?? 0;
  const book = readingPage !== null;
  const complete = picks.every(isSceneIndex);

  function persist(next: Progress, failure: string, keepInMemory = false) {
    try {
      if (next.book || next.draft || next.expired)
        localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch {
      if (keepInMemory) setProgress(next);
      setMessage(failure);
      return false;
    }
    setProgress(next);
    setMessage("");
    return true;
  }

  function updateDraft(next: Draft) {
    persist(
      { ...progress, draft: next },
      "El navegador no pudo guardar tu borrador. Puedes seguir aquí mientras esta página esté abierta.",
      true,
    );
  }

  function choose(n: number) {
    updateDraft({
      picks: picks.map((old, i) => (i === step ? n : old)),
      step,
      page: null,
      until: storyExpiry(),
    });
  }

  function selectStep(next: number) {
    if (draft) updateDraft({ ...draft, step: next, page: null });
    else setStartStep(next);
  }

  function turnPage(next: number) {
    if (saved) {
      persist(
        { ...progress, book: { ...saved, page: next } },
        "El navegador no pudo recordar esta página.",
        true,
      );
    } else if (draft) updateDraft({ ...draft, page: next });
  }

  function editBook() {
    setReadingSaved(false);
    if (saved && draft) return;
    if (saved) {
      updateDraft({
        picks: saved.picks,
        until: storyExpiry(),
        step: page,
        page: null,
      });
    } else if (draft) selectStep(page);
  }

  function save() {
    if (!complete) return;
    if (
      persist(
        {
          book: {
            picks: picks.filter(isSceneIndex),
            until: storyExpiry(),
            page,
          },
          draft: null,
          expired: false,
        },
        "Puedes leerlo aquí. El dispositivo no ha permitido guardar el libro.",
      )
    ) {
      setReadingSaved(true);
      setMessage(
        "Guardaste tu libro en este perfil y dispositivo durante 7 días.",
      );
    }
  }

  function discardDraft() {
    if (
      persist(
        { ...progress, draft: null },
        "No se pudo borrar tu borrador. Inténtalo otra vez.",
      )
    ) {
      setStartStep(0);
      setReadingSaved(Boolean(savedBook));
      setMessage("Borraste tu borrador.");
    }
  }

  function removeBook() {
    if (
      persist(
        { ...progress, book: null, expired: false },
        "No se pudo borrar el libro del dispositivo. Inténtalo otra vez.",
      )
    ) {
      setReadingSaved(false);
      setMessage("Borraste el libro guardado.");
    }
  }

  const count = picks.filter((n) => n !== null).length;
  const current = scenes[book ? page : step],
    picked = picks[book ? page : step],
    card = picked === null ? null : current.cards[picked];
  return (
    <article className={css.studio}>
      <nav>
        <Link href="/biblioteca">← Mi espacio de lectura</Link>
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
                onClick={() => turnPage(page - 1)}
              >
                Página anterior
              </button>
              <button
                type="button"
                disabled={page === 2}
                onClick={() => turnPage(page + 1)}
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
              <button type="button" onClick={editBook}>
                {saved && draft ? "Retomar mi borrador" : "Editar mi cuento"}
              </button>
              {!saved && (
                <button type="button" onClick={save}>
                  {savedBook ? "Guardar nueva versión" : "Guardar mi libro"}
                </button>
              )}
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
                  onClick={() => selectStep(i)}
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
                  onClick={() => selectStep(step + 1)}
                >
                  Elegir la siguiente escena
                </button>
              )}
              <button
                disabled={!complete}
                type="button"
                onClick={() => {
                  if (draft) updateDraft({ ...draft, page: 0 });
                }}
              >
                Leer mi libro
              </button>
            </div>
          </>
        )}
        {savedBook && !saved && (
          <div className={css.tabs}>
            <button type="button" onClick={() => setReadingSaved(true)}>
              Leer mi libro guardado
            </button>
          </div>
        )}
        <p role="status">
          {message ||
            (draft && !saved
              ? "Tu borrador se conserva en este navegador durante 7 días."
              : "")}
        </p>
      </section>
      {draft && (
        <details>
          <summary>Descartar borrador</summary>
          <p>Se borrarán las escenas de tu borrador.</p>
          <button type="button" className="button" onClick={discardDraft}>
            Confirmar descarte
          </button>
        </details>
      )}
      {savedBook && (
        <details>
          <summary>Borrar mi libro guardado</summary>
          <p>Se borrará el cuento de este perfil en este dispositivo.</p>
          <button type="button" className="button" onClick={removeBook}>
            Confirmar borrado
          </button>
        </details>
      )}
    </article>
  );
}
