"use client";
import { useActionState, useState, type ReactNode } from "react";
import { studentAction } from "./actions";
import { formatStudentCode } from "./student-code";
import styles from "../aula/learning.module.css";
import readerStyles from "./lector.module.css";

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

export function StudentForm({
  action,
  button,
  children,
}: {
  action: string;
  button: string;
  children?: ReactNode;
}) {
  const [error, submit, pending] = useActionState(studentAction, "");
  return (
    <form action={submit} className={styles.form}>
      <input type="hidden" name="action" value={action} />
      {children}
      <button className="button" disabled={pending}>
        {pending ? "Un momento…" : button}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
