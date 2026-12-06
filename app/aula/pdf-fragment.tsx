"use client";

import { useEffect, useRef, useState } from "react";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  TextContent,
} from "pdfjs-dist/types/src/display/api";

import {
  classroomBookMaxCharacters as maxCharacters,
  classroomBookMaxPages,
} from "@/servidor-cuentas/classroom-book.mjs";
const maxBytes = 16 * 1024 * 1024;

async function readPdfText(
  doc: PDFDocumentProxy,
  first: number,
  last: number,
  book: boolean,
) {
  let text = "";
  for (let page = first; page <= last; page++) {
    const source = await doc.getPage(page);
    const reader = source
      .streamTextContent({ includeMarkedContent: false })
      .getReader();
    if (text) text += "\n\n";
    const pageStart = text.length;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        for (const item of (chunk.value as TextContent).items) {
          if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
          if (text.length > maxCharacters) {
            await reader.cancel();
            return { text, clipped: true, emptyPage: null };
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
    if (book && !text.slice(pageStart).trim()) {
      return { text, clipped: false, emptyPage: page };
    }
  }
  return { text, clipped: false, emptyPage: null };
}

export function PdfFragment({
  onUse,
  book = false,
}: {
  onUse: (fragment: string) => boolean;
  book?: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [page, setPage] = useState("1");
  const [preview, setPreview] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const job = useRef(0);
  const current = useRef<PDFDocumentLoadingTask | null>(null);
  function stop() {
    job.current++;
    const task = current.current;
    current.current = null;
    void task?.destroy().catch(() => {});
  }
  useEffect(
    () => () => {
      stop();
    },
    [],
  );

  function reset() {
    stop();
    setBusy(false);
    setPreview("");
    setMessage("");
  }
  async function extract() {
    if (
      !file ||
      (!book && (!Number.isInteger(Number(page)) || Number(page) < 1))
    ) {
      setMessage(
        book ? "Selecciona un PDF." : "Selecciona un PDF y una página válida.",
      );
      return;
    }
    reset();
    const number = job.current;
    setBusy(true);
    let task: PDFDocumentLoadingTask | null = null;
    const timer = setTimeout(() => {
      if (job.current === number) {
        stop();
        setBusy(false);
        setMessage(
          book
            ? "El PDF tardó demasiado. Prueba con un archivo más corto o pega el texto."
            : "La página tardó demasiado en abrirse. Puedes pegar un fragmento de texto.",
        );
      }
    }, 15000);
    try {
      const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const data = new Uint8Array(await file.arrayBuffer());
      if (job.current !== number) return;
      pdf.GlobalWorkerOptions.workerSrc = "/recursos/pdf/" + pdf.version;
      task = pdf.getDocument({
        data,
        stopAtErrors: true,
        disableFontFace: true,
        useSystemFonts: false,
        useWasm: false,
        useWorkerFetch: false,
      });
      current.current = task;
      const doc = await task.promise;
      const permissions = await doc.getPermissions();
      if (job.current !== number) return;
      if (permissions && !permissions.has(pdf.PermissionFlag.COPY)) {
        setMessage("Este PDF restringe la copia de su texto.");
        return;
      }
      if (book && doc.numPages > classroomBookMaxPages) {
        setMessage(
          `El PDF tiene ${doc.numPages} páginas. Elige uno de hasta ${classroomBookMaxPages} o pega solo el cuento.`,
        );
        return;
      }
      if (!book && Number(page) > doc.numPages) {
        setMessage(
          "El documento tiene " +
            doc.numPages +
            " páginas. Elige una de ellas.",
        );
        return;
      }
      const {
        text: result,
        clipped,
        emptyPage,
      } = await readPdfText(
        doc,
        book ? 1 : Number(page),
        book ? doc.numPages : Number(page),
        book,
      );
      if (job.current !== number) return;
      if (book && (clipped || emptyPage)) {
        setMessage(
          clipped
            ? "El cuento supera los 12 000 caracteres. Elige un PDF más corto o pega el texto que quieras compartir."
            : `La página ${emptyPage} no tiene texto seleccionable. Usa un PDF con texto o transcribe el cuento para importarlo completo.`,
        );
        return;
      }
      const text = result.slice(0, maxCharacters).trim();
      setPreview(text);
      setMessage(
        !text
          ? "Esta página no contiene texto seleccionable. Puedes transcribir el fragmento."
          : clipped
            ? "Se muestran los primeros 12 000 caracteres de esta página. Elige el fragmento que vas a usar."
            : book
              ? `Documento de ${doc.numPages} ${doc.numPages === 1 ? "página" : "páginas"}. Revisa el texto extraído antes de usarlo.`
              : "Página " +
                page +
                " de " +
                doc.numPages +
                ". Revisa el fragmento antes de añadirlo.",
      );
    } catch (error) {
      if (job.current === number)
        setMessage(
          error instanceof Error && error.name === "PasswordException"
            ? "El PDF está protegido por contraseña. Elige un documento autorizado con texto disponible."
            : book
              ? "No pudimos leer este PDF. Puedes pegar el texto autorizado del cuento."
              : "No pudimos extraer esta página. Puedes pegar un fragmento autorizado.",
        );
    } finally {
      clearTimeout(timer);
      if (current.current === task) current.current = null;
      if (job.current === number) {
        setBusy(false);
        await task?.destroy().catch(() => {});
      }
    }
  }
  return (
    <details>
      <summary>
        {book
          ? "Importar un cuento en PDF"
          : "Extraer texto de un libro o cuaderno PDF"}
      </summary>
      <p>
        {book
          ? "El PDF se abre en este dispositivo. Elige un cuento de hasta 15 páginas y 16 MB con texto seleccionable. Solo se guarda el texto que revises."
          : "El PDF se abre en este dispositivo. Solo se guarda el fragmento que revises y añadas a la actividad. Elige un documento autorizado de hasta 16 MB con texto seleccionable."}
      </p>
      <label>
        Elegir PDF en este dispositivo
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => {
            reset();
            const next = e.currentTarget.files?.[0] ?? null;
            if (
              next &&
              (!next.name.toLowerCase().endsWith(".pdf") ||
                next.size > maxBytes)
            ) {
              setFile(null);
              e.currentTarget.value = "";
              setMessage("Elige un PDF de hasta 16 MB.");
              return;
            }
            setFile(next);
            setPage("1");
          }}
        />
      </label>
      {file && (
        <>
          {!book && (
            <label>
              Página que quieres leer
              <input
                type="number"
                min="1"
                step="1"
                value={page}
                onChange={(e) => {
                  reset();
                  setPage(e.target.value);
                }}
              />
            </label>
          )}
          <button
            type="button"
            className="button button-outline"
            onClick={extract}
            disabled={busy}
          >
            {book
              ? busy
                ? "Leyendo el PDF…"
                : "Extraer el texto del cuento"
              : busy
                ? "Leyendo la página…"
                : "Extraer esta página"}
          </button>
        </>
      )}
      <p role="status">{message}</p>
      <small>
        <a href="/licencias/pdfjs-LICENSE.txt">Licencia de PDF.js</a>
      </small>
      {preview !== "" && (
        <>
          <label>
            {book
              ? "Texto extraído del cuento"
              : "Fragmento extraído para revisar"}
            <textarea
              rows={5}
              maxLength={maxCharacters}
              value={preview}
              onChange={(e) => setPreview(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="button button-outline"
            onClick={() => {
              if (!preview.trim()) return;
              if (onUse(preview.trim())) {
                setPreview("");
                setMessage(
                  book
                    ? "Texto añadido al libro."
                    : "Fragmento añadido al texto de lectura. Puedes editarlo antes de guardar.",
                );
              } else
                setMessage(
                  "Reduce el fragmento. El texto completo de la actividad admite hasta 12 000 caracteres.",
                );
            }}
          >
            {book ? "Usar este texto en el libro" : "Añadir fragmento al texto"}
          </button>
        </>
      )}
    </details>
  );
}
