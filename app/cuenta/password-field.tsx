import { Eye, EyeOff } from "lucide-react";
import styles from "./cuenta.module.css";

export function PasswordField({
  current = false,
  visible,
  onToggle,
}: {
  current?: boolean;
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <div className={styles.passwordField}>
      <label htmlFor="account-password">
        {current ? "Contraseña" : "Nueva contraseña"}
      </label>
      <div className={styles.passwordInput}>
        <input
          id="account-password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={current ? "current-password" : "new-password"}
          enterKeyHint={current ? "go" : "done"}
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={current ? undefined : "password-length"}
          minLength={current ? undefined : 8}
          maxLength={256}
          required
        />
        <button
          type="button"
          aria-controls="account-password"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className={styles.passwordToggle}
          onClick={onToggle}
        >
          {visible ? (
            <EyeOff size={17} aria-hidden="true" />
          ) : (
            <Eye size={17} aria-hidden="true" />
          )}
          <span>{visible ? "Ocultar" : "Mostrar"}</span>
        </button>
      </div>
      {!current && (
        <small id="password-length">Usa entre 8 y 128 caracteres.</small>
      )}
    </div>
  );
}
