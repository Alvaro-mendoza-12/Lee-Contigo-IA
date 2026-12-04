"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Printer } from "lucide-react";
import { escenas } from "./escenas";
import s from "./presentacion.module.css";

const url = (index: number) => `/presentacion?paso=${index + 1}#demostracion`;

export function Demo({ index }: { index: number }) {
  const scene = escenas[index];
  const [answer, setAnswer] = useState<number | null>(null);
  return (
    <div className={s.demoLayout}>
      <nav aria-label="Momentos de la demostración" className={s.sceneNav}>
        <ol>
          {escenas.map((item, i) => (
            <li key={item.menu}>
              <Link
                prefetch={false}
                href={url(i)}
                aria-current={i === index ? "step" : undefined}
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                {item.menu}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <div className={s.scene}>
        <p className={s.actor}>
          {scene.actor} · {index + 1} de {escenas.length}
        </p>
        <h3>{scene.title}</h3>
        <p>{scene.evidence}</p>
        <fieldset className={s.challenge}>
          <legend>{scene.question}</legend>
          <div>
            {scene.options.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={answer === i}
                onClick={() => setAnswer(i)}
              >
                {label}
              </button>
            ))}
          </div>
          <p role="status" className={answer === null ? s.silent : s.reply}>
            {answer === null ? "" : scene.replies[answer]}
          </p>
        </fieldset>
        <Link href={scene.href} className={s.flow}>
          {scene.link} <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <div className={s.pager}>
          {index > 0 && (
            <Link prefetch={false} href={url(index - 1)}>
              <ArrowLeft size={16} aria-hidden="true" /> Anterior
            </Link>
          )}
          <Link
            prefetch={false}
            href={url(index === escenas.length - 1 ? 0 : index + 1)}
          >
            {index === escenas.length - 1
              ? "Volver al comienzo"
              : "Siguiente momento"}{" "}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PrintButton() {
  return (
    <button
      className={s.printButton}
      type="button"
      onClick={() => window.print()}
    >
      <Printer aria-hidden="true" size={17} /> Imprimir presentación
    </button>
  );
}
