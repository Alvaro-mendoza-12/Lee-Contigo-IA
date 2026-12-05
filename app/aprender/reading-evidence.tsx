"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Highlighter } from "lucide-react";
import { readingSentences } from "@/lib/reading-evidence";
import styles from "./lector.module.css";

export type ReadingReview = {
  question: string;
  kind: "sentences" | "sounds";
  example?: { expected: string; explanation: string | null } | null;
};

export function ReadingEvidence({
  text,
  large,
  review,
}: {
  text: string;
  large: boolean;
  review: ReadingReview;
}) {
  const [sentences, setSentences] = useState<string[]>([]);
  const [marking, setMarking] = useState(false);
  const [marked, setMarked] = useState<number[]>([]);
  const [draft, setDraft] = useState("");
  const firstSentence = useRef<HTMLButtonElement>(null);
  const isSound = review.kind === "sounds";

  useEffect(() => {
    if (marking) firstSentence.current?.focus();
  }, [marking]);

  function toggleMark(index: number) {
    setMarked((previous) =>
      previous.includes(index)
        ? previous.filter((number) => number !== index)
        : previous.length < 2
          ? [...previous, index]
          : previous,
    );
  }

  function openMarks() {
    if (!sentences.length) setSentences(readingSentences(text));
    setMarking(true);
  }

  return (
    <>
      {marking ? (
        <section
          className={styles.evidencePicker}
          aria-labelledby="marcar-frases"
        >
          <h3 id="marcar-frases">Elige una o dos frases</h3>
          <ul className={large ? styles.large : styles.passage} role="list">
            {sentences.map((sentence, index) => {
              const selected = marked.includes(index);
              return (
                <li key={index}>
                  <button
                    ref={index === 0 ? firstSentence : undefined}
                    type="button"
                    aria-pressed={selected}
                    aria-disabled={!selected && marked.length === 2}
                    onClick={() => toggleMark(index)}
                  >
                    <span>{sentence}</span>
                    {selected && <Check size={18} aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className={styles.evidenceCount} role="status">
            {marked.length} de 2 frases marcadas
          </p>
          <a className={styles.evidenceLink} href="#razon-lectura">
            Ir a explicar mi pista
          </a>
        </section>
      ) : (
        <p className={large ? styles.large : styles.passage}>{text}</p>
      )}
      <aside className={styles.extension} aria-labelledby="razon-lectura">
        <h3 id="razon-lectura" tabIndex={-1}>
          Volvamos al texto
        </h3>
        <p>{review.question}</p>
        <p>
          {isSound
            ? "Di las palabras despacio. Cuenta qué sílabas compartían o cómo las juntaste."
            : "Señala la parte que te ayudó. Explica con tus palabras cómo se relaciona con tu respuesta."}
        </p>
        {!isSound && (
          <>
            <button
              className="button button-outline"
              type="button"
              aria-expanded={marking}
              onClick={() => {
                if (marking) setMarking(false);
                else openMarks();
              }}
            >
              <Highlighter size={18} aria-hidden="true" />
              {marking
                ? "Ver el texto seguido"
                : "Marcar una pista en el texto"}
            </button>
            {!!marked.length && (
              <blockquote
                className={styles.markedEvidence}
                aria-label="Mis pistas"
              >
                {[...marked]
                  .sort((a, b) => a - b)
                  .map((index) => (
                    <p key={index}>{sentences[index]}</p>
                  ))}
              </blockquote>
            )}
          </>
        )}
        <details>
          <summary>Escribir mi razón</summary>
          <label className={styles.evidenceDraft}>
            Mi explicación
            <textarea
              rows={3}
              maxLength={350}
              placeholder={
                isSound
                  ? "Las sílabas que usé fueron…"
                  : "Esta parte me ayudó porque…"
              }
              value={draft}
              onChange={({ target }) => setDraft(target.value)}
              aria-describedby="razon-lectura-temporal"
            />
          </label>
          <p className={styles.evidenceCount} id="razon-lectura-temporal">
            Puedes decirla en voz alta. Lo que escribas aquí se borra al salir o
            recargar.
          </p>
        </details>
        {review.example && (
          <details>
            <summary>Ver un ejemplo de explicación</summary>
            <p>
              <strong>{review.example.expected}</strong>
            </p>
            {review.example.explanation && <p>{review.example.explanation}</p>}
          </details>
        )}
      </aside>
    </>
  );
}
