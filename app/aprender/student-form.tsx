"use client";
import { startTransition, useActionState, useContext, useState } from "react";
import { saveStudentAnswer, studentAction } from "./actions";
import { formatStudentCode } from "./student-code";
import { AnswerDraftContext } from "./live-library";
import styles from "../aula/learning.module.css";
import readerStyles from "./lector.module.css";

export function ReaderLoginForm() {
  const [error, submit, pending] = useActionState(studentAction, "");
  const [edited, setEdited] = useState(false);
  const [visible, setVisible] = useState(false);
  const message = edited || pending ? "" : error;
  const described = message ? "reader-login-error" : undefined;

  return (
    <form
      action={submit}
      onSubmit={() => {
        setEdited(false);
        setVisible(false);
      }}
      onChange={() => setEdited(true)}
      onReset={(event) => {
        // After a refused attempt keep the username and clear only the password.
        event.preventDefault();
        const password = event.currentTarget.elements.namedItem("password");
        if (password instanceof HTMLInputElement) password.value = "";
      }}
      className={readerStyles.loginForm}
    >
      <input type="hidden" name="action" value="reader-login" />
      <label htmlFor="reader-username">Tu usuario</label>
      <input
        id="reader-username"
        name="username"
        required
        maxLength={64}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="next"
        aria-describedby={described}
        aria-invalid={message ? true : undefined}
      />
      <label htmlFor="reader-password">Tu contraseña</label>
      <div className={readerStyles.passwordRow}>
        <input
          id="reader-password"
          name="password"
          type={visible ? "text" : "password"}
          required
          maxLength={256}
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          aria-describedby={described}
          aria-invalid={message ? true : undefined}
        />
        <button
          type="button"
          className={readerStyles.reveal}
          aria-controls="reader-password"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {message && (
        <p
          id="reader-login-error"
          role="alert"
          className={readerStyles.codeError}
        >
          {message}
        </p>
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Entrando…" : "Entrar a mis lecturas"}
      </button>
    </form>
  );
}

export function StudentCodeForm() {
  const [error, submit, pending] = useActionState(studentAction, "");
  const [code, setCode] = useState("");
  const [edited, setEdited] = useState(false);
  const message = edited || pending ? "" : error;

  return (
    <form
      action={submit}
      onSubmit={() => setEdited(false)}
      className={readerStyles.codeForm}
    >
      <input type="hidden" name="action" value="enter" />
      <label htmlFor="student-code">Código de estudiante</label>
      <p id="student-code-help">Escribe o pega los cuatro grupos completos.</p>
      <p id="student-code-example" className={readerStyles.codeExample}>
        Ejemplo <code>AB12 CD34 EF56 7890</code>
      </p>
      <input
        id="student-code"
        name="code"
        value={code}
        onChange={(event) => {
          setCode(event.currentTarget.value);
          setEdited(true);
        }}
        onBlur={() => setCode(formatStudentCode)}
        required
        maxLength={64}
        autoCapitalize="characters"
        autoComplete="one-time-code"
        enterKeyHint="go"
        spellCheck={false}
        aria-describedby={
          message
            ? "student-code-help student-code-example student-code-error"
            : "student-code-help student-code-example"
        }
        aria-invalid={message ? true : undefined}
      />
      {message && (
        <p
          id="student-code-error"
          role="alert"
          className={readerStyles.codeError}
        >
          {message}
        </p>
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Abriendo tus lecturas…" : "Abrir mis lecturas"}
      </button>
    </form>
  );
}

async function submitReading(previous: string, form: FormData) {
  try {
    return await studentAction(previous, form);
  } catch {
    return "Se cortó la conexión. Vuelve a probar.";
  }
}

export function StudentAnswerForm({
  taskId,
  revision,
  question,
  choices,
}: {
  taskId: string;
  revision: number;
  question: string;
  choices: string[];
}) {
  const [error, submit, pending] = useActionState(submitReading, "");
  const { draft, saveDraft } = useContext(AnswerDraftContext);

  return (
    <form
      action={saveStudentAnswer}
      className={styles.form}
      onSubmit={(event) => {
        // Let the server refresh the activity after a save. A failed send leaves the native form intact.
        event.preventDefault();
        const answer = new FormData(event.currentTarget);
        startTransition(() => submit(answer));
      }}
    >
      <input type="hidden" name="action" value="submit" />
      <input type="hidden" name="taskId" value={taskId} />
      <input type="hidden" name="revision" value={revision} />
      <fieldset className={styles.options} disabled={pending}>
        <legend>{question}</legend>
        {choices.map((label, i) => (
          <label className={styles.choice} key={i}>
            <input
              name="choice"
              type="radio"
              value={i}
              defaultChecked={
                draft?.task === taskId &&
                draft.revision === revision &&
                draft.choice === i
              }
              onChange={() => saveDraft({ task: taskId, revision, choice: i })}
              required
            />
            {label}
          </label>
        ))}
      </fieldset>
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Un momento…" : "Comprobar mi respuesta"}
      </button>
      {!pending && error && <p role="alert">{error}</p>}
    </form>
  );
}

export function StudentBookForm({ taskId }: { taskId: string }) {
  const [error, submit, pending] = useActionState(submitReading, "");
  return (
    <form action={submit} className={styles.form}>
      <input type="hidden" name="action" value="complete-reading" />
      <input type="hidden" name="taskId" value={taskId} />
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Guardando…" : "Terminé de leer"}
      </button>
      {!pending && error && <p role="alert">{error}</p>}
    </form>
  );
}

export function StudentLogoutForm() {
  const [error, submit, pending] = useActionState(studentAction, "");
  return (
    <form action={submit} className={styles.form}>
      <input type="hidden" name="action" value="logout" />
      <button
        type="submit"
        className="button button-outline"
        disabled={pending}
      >
        {pending ? "Un momento…" : "Salir de mi espacio"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
