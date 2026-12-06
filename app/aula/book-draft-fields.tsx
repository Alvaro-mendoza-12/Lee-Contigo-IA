"use client";

import { useRef, useState } from "react";
import {
  classroomBookMaxCharacters,
  classroomBookMaxPages,
} from "@/servidor-cuentas/classroom-book.mjs";
import { ClassroomBook } from "../aprender/classroom-book";
import { PdfFragment } from "./pdf-fragment";
import styles from "./learning.module.css";

export function BookDraftFields({
  title,
  text,
  pages,
  onTitle,
  onText,
}: {
  title: string;
  text: string;
  pages: string[];
  onTitle: (value: string) => void;
  onText: (value: string) => void;
}) {
  const [message, setMessage] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileVersion = useRef(0);
  const fits = pages.length > 0 && pages.length <= classroomBookMaxPages;

  async function readTextFile(file: File) {
    const version = ++fileVersion.current;
    setMessage("");
    if (!file.name.toLowerCase().endsWith(".txt") || file.size > 32 * 1024) {
      setMessage("Elige un archivo .txt de hasta 32 KB.");
      return;
    }
    try {
      const content = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      if (version !== fileVersion.current) return;
      if (
        !content.trim() ||
        content.trim().length > classroomBookMaxCharacters
      ) {
        setMessage("Elige un cuento corto de hasta 12 000 caracteres.");
        return;
      }
      onText(content.trim());
      setMessage("Texto importado. Revísalo antes de compartirlo.");
    } catch {
      if (version === fileVersion.current) {
        setMessage("Guarda el archivo como texto UTF-8 y vuelve a elegirlo.");
      }
    }
  }

  return (
    <>
      <label>
        Título del libro
        <input
          name="title"
          required
          maxLength={100}
          value={title}
          onChange={(event) => onTitle(event.currentTarget.value)}
        />
      </label>
      <label>
        Texto del cuento
        <textarea
          name="passage"
          rows={9}
          required
          maxLength={classroomBookMaxCharacters}
          value={text}
          aria-describedby="classroom-book-limit"
          onChange={(event) => {
            fileVersion.current++;
            onText(event.currentTarget.value);
            setMessage("");
          }}
        />
      </label>
      <p id="classroom-book-limit">
        Hasta {classroomBookMaxPages} páginas de lectura y 12 000 caracteres.
        Usa material autorizado y evita datos personales de los lectores.
      </p>
      <div className={styles.bookImport}>
        <label>
          Importar un archivo .txt
          <input
            type="file"
            accept=".txt,text/plain"
            onChange={(event) => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              if (file) void readTextFile(file);
              input.value = "";
            }}
          />
        </label>
        <PdfFragment
          book
          onUse={(fragment) => {
            fileVersion.current++;
            onText(fragment);
            setMessage("Texto importado. Revísalo antes de compartirlo.");
            return true;
          }}
        />
      </div>
      {message && <p role="status">{message}</p>}
      {!!pages.length && (
        <p role="status">
          {fits
            ? pages.length === 1
              ? "El libro tiene 1 página de lectura."
              : `El libro tiene ${pages.length} páginas de lectura.`
            : `El texto ocupa ${pages.length} páginas. Acórtalo a ${classroomBookMaxPages} para compartirlo.`}
        </p>
      )}
      {fits && (
        <details
          className={styles.disclosure}
          onToggle={(event) => setPreviewOpen(event.currentTarget.open)}
        >
          <summary>Vista previa del libro</summary>
          {previewOpen && (
            <ClassroomBook
              title={title.trim() || "Libro de aula"}
              pages={pages}
            >
              <p>Última página del libro.</p>
            </ClassroomBook>
          )}
        </details>
      )}
    </>
  );
}
