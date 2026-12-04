"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { updateLearning, type FormResult } from "../actions";
import { generatedStorySchema } from "@/lib/story-creator";
import { stages, type Stage } from "@/lib/learning";
import styles from "../learning.module.css";
import layout from "./ruta.module.css";

const prompts = [
  "Un pájaro de papel pierde una de sus alas y dos personajes imaginarios comparan maneras de ayudarlo a volar.",
  "Dos exploradores imaginarios observan en el huerto unas huellas diferentes y contrastan sus explicaciones.",
  "En una feria imaginaria, dos artesanos preparan juntos un cartel para explicar cómo trabajan.",
];
export function DraftWorkshop({
  space,
  profile,
  stage,
}: {
  space: string;
  profile: string;
  stage: Stage;
}) {
  const [idea, setIdea] = useState(prompts[0]);
  const [level, setLevel] = useState("paso");
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [story, setStory] = useState<ReturnType<
    typeof generatedStorySchema.parse
  > | null>(null);
  const [question, setQuestion] = useState(0);
  const [result, action, pending] = useActionState(updateLearning, {
    message: "",
  } as FormResult);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function generate() {
    if (!approved || busy) return;
    setStatus("");
    setBusy(true);
    const request = new AbortController();
    controller.current = request;
    try {
      const reply = await fetch("/api/crear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        referrerPolicy: "no-referrer",
        body: JSON.stringify({ idea, level, adultReviewed: true }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(55000)]),
      });
      const body = await reply.json();
      const parsed = generatedStorySchema.safeParse(body.story);
      if (!reply.ok || !parsed.success) {
        setStatus(
          reply.status === 401
            ? "Vuelve a entrar con tu cuenta adulta."
            : reply.status === 429
              ? "Ya se está preparando otra propuesta. Puedes usar la colección."
              : "No se pudo obtener un borrador revisado. La colección de lecturas originales sigue disponible.",
        );
        return;
      }
      setQuestion(0);
      setStory(parsed.data);
      setStatus("Borrador listo para tu revisión.");
    } catch {
      if (!request.signal.aborted)
        setStatus(
          "No se pudo terminar el borrador. Puedes elegir una lectura de la colección.",
        );
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }
  const q = story?.questions[question];
  return (
    <details className={layout.preview}>
      <summary>Preparar un borrador de actividad con IA</summary>
      <p>
        La persona adulta elige una idea editorial. El generador recibe esa idea
        y la dificultad elegida aquí. Los adjuntos, informes y preferencias del
        lector se quedan fuera de la solicitud.
      </p>
      {!story && (
        <div className={styles.form}>
          <label>
            Idea para el borrador
            <select
              value={idea}
              disabled={busy}
              onChange={(e) => {
                setIdea(e.target.value);
                setApproved(false);
              }}
            >
              {prompts.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Dificultad del borrador
            <select
              value={level}
              disabled={busy}
              onChange={(e) => {
                setLevel(e.target.value);
                setApproved(false);
              }}
            >
              <option value="paso">Paso a paso</option>
              <option value="reto">Un reto más</option>
            </select>
          </label>
          <label>
            <span>
              <input
                type="checkbox"
                checked={approved}
                disabled={busy}
                onChange={(e) => setApproved(e.target.checked)}
              />{" "}
              He revisado la idea que se enviará al generador.
            </span>
          </label>
          <button
            className="button"
            disabled={busy || !approved}
            type="button"
            onClick={generate}
          >
            {busy ? "Preparando…" : "Generar borrador"}
          </button>
        </div>
      )}
      <p role="status">{status}</p>
      {story && q && (
        <>
          <label>
            Pregunta sugerida
            <select
              value={question}
              disabled={pending}
              onChange={(e) => setQuestion(Number(e.target.value))}
            >
              {story.questions.map((entry, i) => (
                <option key={entry.prompt} value={i}>
                  {entry.prompt}
                </option>
              ))}
            </select>
          </label>
          <form className={styles.form} action={action}>
            <input type="hidden" name="workspaceId" value={space} />
            <input type="hidden" name="operation" value="assign" />
            <input type="hidden" name="target" value={"profile:" + profile} />
            <label>
              Título revisado
              <input
                required
                name="title"
                maxLength={100}
                defaultValue={story.title}
              />
            </label>
            <label>
              Pasaje revisado
              <textarea
                required
                name="passage"
                rows={7}
                maxLength={12000}
                defaultValue={story.paragraphs.join("\n\n")}
              />
            </label>
            <fieldset key={question} className={styles.form}>
              <legend>Revisar la pregunta elegida</legend>
              <label>
                Pregunta revisada
                <textarea
                  required
                  name="question"
                  maxLength={250}
                  defaultValue={q.prompt}
                />
              </label>
              {q.options.map((answer, i) => (
                <label key={i}>
                  Opción {i + 1}
                  <input
                    required
                    name={["a", "b", "c"][i]}
                    maxLength={160}
                    defaultValue={answer}
                  />
                </label>
              ))}
              <label>
                Respuesta que confirma el adulto
                <select name="correct" defaultValue={q.correctIndex}>
                  {[0, 1, 2].map((i) => (
                    <option key={i} value={i}>
                      Opción {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Pista revisada
                <input
                  required
                  name="hint"
                  maxLength={250}
                  defaultValue={q.hints[0]}
                />
              </label>
              <p>
                Comprueba la respuesta en este pasaje sugerido por el generador:
                «{q.evidenceQuote}».
              </p>
            </fieldset>
            <label>
              Etapa para esta actividad
              <select defaultValue={stage} name="level">
                {(Object.keys(stages) as Stage[]).map((s) => (
                  <option key={s} value={s}>
                    {stages[s].name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>
                <input type="checkbox" required name="rights" /> He comprobado
                el contenido, la clave, su adecuación para este perfil ficticio
                y el permiso para compartirlo.
              </span>
            </label>
            <button type="submit" className="button" disabled={pending}>
              {pending ? "Asignando…" : "Asignar borrador revisado"}
            </button>
            <p role="status">{result.message}</p>
          </form>
          <button
            type="button"
            className="button"
            onClick={() => {
              setStory(null);
              setApproved(false);
              setStatus("");
            }}
          >
            Descartar el borrador actual
          </button>
        </>
      )}
    </details>
  );
}
