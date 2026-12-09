"use client";
import Link from "next/link";
import {
  useActionState,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { updateLearning, type FormResult } from "./actions";
import {
  allowsReaderProcessing,
  samples,
  stages,
  type Dashboard,
  type Stage,
} from "@/lib/learning";
import styles from "./learning.module.css";
import { PdfFragment } from "./pdf-fragment";
import { BookDraftFields } from "./book-draft-fields";
import {
  classroomBookMaxPages,
  paginateClassroomBook,
} from "@/servidor-cuentas/classroom-book.mjs";

export function DestinationOptions({ data }: { data: Dashboard }) {
  const active = data.profiles.filter(
    (p) => !p.archived && allowsReaderProcessing(p),
  );
  return (
    <>
      {active.map((p) => (
        <option key={p.id} value={"profile:" + p.id}>
          {p.alias} · {stages[p.level].name}
        </option>
      ))}
      {data.groups
        .filter((g) => active.some((p) => p.groupId === g.id))
        .map((g) => (
          <option key={g.id} value={"group:" + g.id}>
            Grupo completo · {g.name}
          </option>
        ))}
    </>
  );
}

export function SchoolForm({
  operation,
  space,
  button,
  children,
  profile,
  disabled = false,
}: {
  operation: string;
  space: string;
  button: string;
  children?: ReactNode;
  profile?: string;
  disabled?: boolean;
}) {
  const [result, action, pending] = useActionState(updateLearning, {
    message: "",
  } as FormResult);
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="workspaceId" value={space} />
      {profile && <input type="hidden" name="profileId" value={profile} />}
      {children}
      <button className="button" disabled={pending || disabled}>
        {pending ? "Guardando…" : button}
      </button>
      <div aria-live="polite">
        {result.message && <p>{result.message}</p>}
        {result.savedMaterialId && (
          <Link
            href={{
              pathname: "/aula",
              query: { espacio: space, material: result.savedMaterialId },
              hash: "material-elegido",
            }}
            prefetch={false}
          >
            Abrir material guardado
          </Link>
        )}
        {result.code && (
          <strong className={styles.code}>
            {result.code.match(/.{1,4}/g)?.join(" ")}
          </strong>
        )}
      </div>
    </form>
  );
}

// Readers never give an email. The adult chooses a pseudonymous username and a
// password and hands them to the reader.
export function ReaderCredentialFields({
  username,
  optional = false,
}: {
  username?: string;
  optional?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className={styles.credentials} aria-describedby={id + "-ayuda"}>
      <legend>
        {username
          ? "Nueva contraseña para " + username
          : optional
            ? "Usuario y contraseña del lector (opcional)"
            : "Usuario y contraseña del lector"}
      </legend>
      <p id={id + "-ayuda"}>
        {username
          ? "Al guardarla, la contraseña anterior deja de servir y se cierra la sesión abierta del lector."
          : "Usa un seudónimo sin nombre completo ni datos de contacto, por ejemplo sofia.3a: de 3 a 30 letras minúsculas, números, punto o guion. La contraseña lleva al menos 6 caracteres."}
      </p>
      {!username && (
        <label>
          Usuario del lector
          <input
            name="username"
            maxLength={30}
            required={!optional}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
      )}
      <label>
        {username ? "Nueva contraseña del lector" : "Contraseña del lector"}
        <input
          name="password"
          minLength={6}
          maxLength={128}
          required={!optional}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      </label>
    </fieldset>
  );
}

export function StageChoice({ initial = "inicial" }: { initial?: Stage }) {
  return (
    <label>
      Etapa de lectura
      <select name="level" defaultValue={initial}>
        {Object.entries(stages).map(([key, stage]) => (
          <option key={key} value={key}>
            {stage.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AssignmentForm({
  space,
  data,
}: {
  space: string;
  data: Dashboard;
}) {
  const active = data.profiles.filter(
    (p) => !p.archived && allowsReaderProcessing(p),
  );
  const [model, setModel] = useState<Stage | "custom" | "book">("custom");
  const [chosenTarget, setChosenTarget] = useState<string | null>(null);
  const target =
    chosenTarget === "library" ||
    (chosenTarget &&
      active.some(
        (p) =>
          chosenTarget === "profile:" + p.id ||
          (p.groupId && chosenTarget === "group:" + p.groupId),
      ))
      ? chosenTarget
      : model === "book" || !active.length
        ? "library"
        : "profile:" + active[0].id;
  const [bookTitle, setBookTitle] = useState("");
  const [bookText, setBookText] = useState("");
  const isBook = model === "book" && data.booksEnabled === true;
  const pages = isBook ? paginateClassroomBook(bookText) : [];
  const [fileError, setFileError] = useState("");
  const passageRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const template =
    model === "custom" || model === "book" ? null : samples[model];
  return (
    <SchoolForm
      operation="assign"
      space={space}
      button={
        isBook
          ? target === "library"
            ? "Guardar libro"
            : "Asignar libro"
          : target === "library"
            ? "Guardar material"
            : "Asignar lectura"
      }
      disabled={isBook && pages.length > classroomBookMaxPages}
    >
      <label>
        Para quién
        <select
          name="target"
          required
          value={target}
          onChange={(e) => setChosenTarget(e.target.value)}
        >
          <DestinationOptions data={data} />
          <option value="library">Solo guardar en mi biblioteca</option>
        </select>
      </label>
      <label>
        Material de partida
        <select
          value={model}
          onChange={(e) => setModel(e.target.value as typeof model)}
        >
          <option value="custom">
            Mi texto, archivo .txt o fragmento de PDF
          </option>
          {data.booksEnabled && (
            <option value="book">Libro de aula (.txt o PDF)</option>
          )}
          {Object.entries(samples).map(([key, s]) => (
            <option key={key} value={key}>
              {s.title} · {stages[key as Stage].name}
            </option>
          ))}
        </select>
      </label>
      {isBook ? (
        <div className={styles.fields}>
          <input type="hidden" name="format" value="book" />
          <StageChoice />
          <BookDraftFields
            title={bookTitle}
            text={bookText}
            pages={pages}
            onTitle={setBookTitle}
            onText={setBookText}
          />
        </div>
      ) : (
        <div key={model} className={styles.fields}>
          <StageChoice
            initial={model === "custom" || model === "book" ? "inicial" : model}
          />
          <label>
            Título del material
            <input
              name="title"
              maxLength={100}
              required
              defaultValue={template?.title}
            />
          </label>
          <label>
            Texto de lectura
            <textarea
              name="passage"
              ref={passageRef}
              rows={5}
              maxLength={12000}
              defaultValue={template?.passage}
              aria-describedby="material-policy"
            />
          </label>
          {!template && (
            <label>
              O adjunta un fragmento .txt
              <input
                name="file"
                ref={fileRef}
                type="file"
                accept=".txt,text/plain"
                aria-describedby="material-policy"
                onChange={(event) => {
                  const field = event.currentTarget;
                  const file = field.files?.[0];
                  const invalid =
                    file &&
                    (!file.name.toLowerCase().endsWith(".txt") ||
                      file.size > 32 * 1024);
                  setFileError(
                    invalid ? "Elige un archivo .txt de hasta 32 KB." : "",
                  );
                  if (invalid) field.value = "";
                }}
              />
            </label>
          )}
          {!template && (
            <PdfFragment
              onUse={(fragment) => {
                const field = passageRef.current;
                if (!field) return false;
                const joined = [field.value.trimEnd(), fragment.trim()]
                  .filter(Boolean)
                  .join("\n\n");
                if (joined.length > 12000) return false;
                field.value = joined;
                if (fileRef.current) fileRef.current.value = "";
                setFileError("");
                return true;
              }}
            />
          )}
          {model === "custom" && fileError && <p role="alert">{fileError}</p>}
          <p id="material-policy">
            Hasta 12 000 caracteres. Para archivos, usa texto UTF-8 de hasta 32
            KB. Omite nombres, contactos y datos personales.
          </p>
          <label>
            Pregunta sobre la lectura
            <input
              name="question"
              required
              maxLength={250}
              defaultValue={template?.question}
            />
          </label>
          {["a", "b", "c"].map((name, i) => (
            <label key={name}>
              Opción {i + 1}
              <input
                name={name}
                maxLength={160}
                required
                defaultValue={template?.choices[i]}
              />
            </label>
          ))}
          <label>
            Opción correcta
            <select name="correct" defaultValue={template?.correct ?? 0}>
              <option value="0">Opción 1</option>
              <option value="1">Opción 2</option>
              <option value="2">Opción 3</option>
            </select>
          </label>
          <label>
            Pista para volver al texto
            <input
              name="hint"
              maxLength={250}
              required
              defaultValue={template?.hint}
            />
          </label>
        </div>
      )}
      <label className={styles.check}>
        <input type="checkbox" required name="rights" /> Es material de
        LeeContigo, de mi autoría o tengo permiso para compartirlo con estos
        lectores.
      </label>
    </SchoolForm>
  );
}
