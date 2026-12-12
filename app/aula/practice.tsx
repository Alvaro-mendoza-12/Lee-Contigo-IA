"use client";
import { useState } from "react";
import { pathwayCatalog, skillNames } from "@/lib/pathway-catalog.mjs";
import { readingSentences } from "@/lib/reading-evidence";
import { paginateClassroomBook } from "@/lib/classroom-book.mjs";
import type { Material, Result } from "@/lib/local-classroom";
type Item = (typeof pathwayCatalog)[number];
export function Practice({
  item,
  finish,
  back,
}: {
  item: Item | Material;
  finish: (r: Result) => void;
  back: () => void;
}) {
  const [page, go] = useState(0),
    [quote, pick] = useState(""),
    [note, write] = useState(""),
    [first, answer] = useState(""),
    [hint, help] = useState(false),
    [done, set] = useState<Result>();
  const pages = paginateClassroomBook(item.passage);
  const lesson = "choices" in item ? item : null;
  function submit(choice: string, index: number) {
    const ok = !lesson || index === lesson.correct;
    if (!ok && !first) {
      answer(choice);
      help(true);
      return;
    }
    const result = {
      key: item.key,
      completedAt: new Date().getTime(),
      attempts: first || hint ? 2 : 1,
      understood: Number(ok),
      quote,
      note,
      answers: lesson
        ? {
            question: lesson.question,
            first: first || choice,
            retry: first ? choice : null,
            expected: lesson.choices[lesson.correct],
            coach: hint ? lesson.hint : null,
          }
        : null,
    };
    set(result);
    finish(result);
  }
  return (
    <article className="sheet">
      <button className="quiet" onClick={back}>
        ← Volver al recorrido
      </button>
      <p className="tag">
        {lesson
          ? skillNames[lesson.skill as keyof typeof skillNames]
          : "Mi biblioteca de aula"}
      </p>
      <h1>{item.title}</h1>
      <p>Elige una frase del texto como pista.</p>
      <div className="passage">
        {readingSentences(pages[page] ?? "").map((s, i) => (
          <button
            key={i}
            disabled={!!done}
            aria-pressed={quote === s}
            onClick={() => pick(quote === s ? "" : s)}
          >
            {s}{" "}
          </button>
        ))}
      </div>
      {pages.length > 1 && (
        <div className="tools">
          <button disabled={!page} onClick={() => go(page - 1)}>
            Anterior
          </button>
          {page + 1} / {pages.length}
          <button
            disabled={page === pages.length - 1}
            onClick={() => go(page + 1)}
          >
            Siguiente
          </button>
        </div>
      )}
      <h2>
        {lesson?.question ?? "¿Cuál es la idea más importante de esta lectura?"}
      </h2>
      {quote && <blockquote>«{quote}»</blockquote>}
      {done ? (
        <div role="status">
          <h3>
            {!lesson
              ? "Lectura completada"
              : done.understood
                ? "¡Lo encontraste!"
                : "Volvamos a mirar el texto"}
          </h3>
          {lesson && (
            <>
              <p>
                {lesson.choices[lesson.correct]} · {lesson.hint}
              </p>
              <p>
                <strong>{lesson.word}</strong> · {lesson.meaning}
              </p>
              <p>{lesson.extension}</p>
            </>
          )}
          <button onClick={back}>Seguir mi camino →</button>
        </div>
      ) : (
        <>
          <label>
            Explica tu idea {lesson ? "(opcional)" : ""}
            <textarea
              value={note}
              maxLength={600}
              onChange={(e) => write(e.target.value)}
              placeholder="Pienso que…"
            />
          </label>
          {lesson ? (
            <>
              {hint ? (
                <p role="status">
                  {first ? "Inténtalo otra vez. " : ""}
                  {lesson.hint}
                </p>
              ) : (
                <button className="quiet" onClick={() => help(true)}>
                  Pedir una pista
                </button>
              )}
              <div className="grid">
                {lesson.choices.map((c: string, i: number) => (
                  <button
                    disabled={first === c}
                    key={c}
                    onClick={() => submit(c, i)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button disabled={!note.trim()} onClick={() => submit(note, 0)}>
              Guardar reflexión
            </button>
          )}
        </>
      )}
    </article>
  );
}
