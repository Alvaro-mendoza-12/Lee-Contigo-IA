"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { NarrationVoice } from "@/lib/narration-voices";
import type { Level } from "@/lib/stories";
import { VoicePicker } from "./voice-picker";
import { InterruptorAudio } from "./interruptor-audio";
import { abrirTutorial } from "./tutorial";
import { BorrarProgreso, SelectorNivel } from "./ajustes-xp";
import { useReadingSpacing } from "./use-reading-spacing";

export function ReadingSettings({
  voice,
  onVoiceChange,
  animate,
  onAnimateChange,
  children,
  expanded = false,
  onExpandedChange,
  mostrarNivel,
  onRestart,
  pageJump,
}: {
  voice: NarrationVoice;
  onVoiceChange: (voice: NarrationVoice) => void;
  animate: boolean;
  onAnimateChange: (animate: boolean) => void;
  children?: ReactNode;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  // Solo el lector lo pasa: el creador elige su nivel antes de crear.
  mostrarNivel?: Level;
  onRestart?: () => void;
  pageJump?: { index: number; total: number; onJump: (page: number) => void };
}) {
  const [open, setOpen] = useState(false);
  const [wideSpacing, changeSpacing] = useReadingSpacing();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    const element = dialog.current;
    document.body.style.overflow = "hidden";
    element?.showModal();
    return () => {
      element?.close();
      document.body.style.overflow = previous;
    };
  }, [open]);
  function close() {
    // Safari keeps outside controls inert until the native dialog is closed.
    dialog.current?.close();
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <div className="reading-settings">
      <button
        className="text-button"
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal size={18} aria-hidden="true" /> Ajustes
      </button>
      <dialog
        ref={dialog}
        id={id}
        className="reader-settings-dialog"
        aria-labelledby={`${id}-title`}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClose={() => {
          if (open) close();
        }}
      >
        <div className="reader-settings-heading">
          <h2 id={`${id}-title`}>Ajustes de lectura</h2>
          <button
            type="button"
            className="text-button"
            aria-label="Cerrar ajustes"
            onClick={close}
          >
            <X size={24} aria-hidden="true" />
          </button>
        </div>
        <div className="reader-settings-options">
          {pageJump && (
            <form
              key={pageJump.index}
              className="reader-page-jump"
              onSubmit={(event) => {
                event.preventDefault();
                const target = Number(
                  new FormData(event.currentTarget).get("page"),
                );
                close();
                pageJump.onJump(target);
              }}
            >
              <label>
                Ir a una página
                <select name="page" defaultValue={pageJump.index}>
                  {Array.from({ length: pageJump.total }, (_, index) => (
                    <option key={index} value={index}>
                      Página {index + 1}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="button button-outline">
                Ir a la página
              </button>
            </form>
          )}
          <VoicePicker value={voice} onChange={onVoiceChange} />
          <label className="book-animation-control">
            <input
              type="checkbox"
              checked={animate}
              onChange={(event) => onAnimateChange(event.target.checked)}
            />
            Animar páginas
          </label>
          <label className="book-animation-control">
            <input
              type="checkbox"
              checked={wideSpacing}
              onChange={(event) => changeSpacing(event.target.checked)}
            />
            Letras más separadas
          </label>
          {onExpandedChange ? (
            <button
              type="button"
              className="button button-outline"
              aria-pressed={expanded}
              onClick={() => {
                close();
                onExpandedChange(!expanded);
              }}
            >
              {expanded ? (
                <Minimize2 size={18} aria-hidden="true" />
              ) : (
                <Maximize2 size={18} aria-hidden="true" />
              )}
              {expanded ? "Cerrar ampliación" : "Ampliar página"}
            </button>
          ) : null}
          <InterruptorAudio />
          <button
            type="button"
            className="button button-outline"
            onClick={() => {
              close();
              onExpandedChange?.(false);
              // Wait for the native settings dialog to close before moving
              // focus to the guide, which lives outside the reader.
              requestAnimationFrame(abrirTutorial);
            }}
          >
            Ver la guía
          </button>
          {mostrarNivel ? <SelectorNivel nivel={mostrarNivel} /> : null}
          {children}
          {onRestart ? (
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                close();
                onRestart();
              }}
            >
              <RotateCcw size={18} aria-hidden="true" /> Leer desde el inicio
            </button>
          ) : null}
          <BorrarProgreso />
        </div>
      </dialog>
    </div>
  );
}
