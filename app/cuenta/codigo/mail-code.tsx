"use client";

import Link from "next/link";
import { Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  longAccountCode,
  mailboxCode,
  recoveryLink,
} from "@/servidor-cuentas/account-code-format.mjs";
import styles from "./codigo.module.css";

const destinations = {
  verificar: {
    title: "Verifica tu correo",
    how: "Pega el código en la cuenta adulta que recibió el correo.",
    href: "/cuenta?destino=verificar",
    next: "Ir a verificar mi correo",
  },
  recuperar: {
    title: "Recupera el acceso",
    how: "Puedes abrir el formulario con este código ya escrito.",
    href: "/cuenta?accion=recuperar",
    next: "Usar este código",
  },
  alta: {
    title: "Crea tu cuenta con la invitación",
    how: "Usa el correo adulto que recibió la invitación y pega el código al crear tu cuenta.",
    href: "/cuenta?accion=invitacion",
    next: "Ir a crear mi cuenta",
  },
  espacio: {
    title: "Únete a tu espacio de lectura",
    how: "Entra con el correo que recibió la invitación y pega el código en el panel.",
    href: "/cuenta?destino=espacio",
    next: "Ir a unirme al espacio",
  },
} as const;

function readCode(hash: string) {
  if (hash.length > 140) return null;
  const fields = new URLSearchParams(hash.slice(1));
  const type = fields.get("tipo");
  if (fields.size !== 2 || !type || !Object.hasOwn(destinations, type))
    return null;
  const raw = fields.get("codigo");
  const code =
    type === "verificar" || type === "recuperar"
      ? mailboxCode(raw)
      : longAccountCode(raw);
  return code
    ? {
        code,
        type,
        destination: destinations[type as keyof typeof destinations],
      }
    : null;
}

export function MailCode() {
  const [result, setResult] = useState<ReturnType<typeof readCode>>(null);
  const [message, setMessage] = useState("");
  const value = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    function readLink() {
      const hash = window.location.hash;
      if (!hash) return;
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname,
      );
      const captured = readCode(hash);
      queueMicrotask(() => {
        setResult(captured);
        setMessage("");
      });
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Código copiado.");
    } catch {
      value.current?.focus();
      value.current?.select();
      setMessage(
        "Seleccionamos el código. Cópialo con el teclado o el menú de tu dispositivo.",
      );
    }
  }

  if (!result)
    return (
      <>
        <h1>Código de tu cuenta adulta</h1>
        <p>
          Abre el enlace del correo o copia allí el código para introducirlo en
          tu cuenta.
        </p>
        <Link className="button" href="/cuenta">
          Abrir mi cuenta
        </Link>
      </>
    );

  const { code, destination, type } = result;
  const short = code.length === 10;
  return (
    <>
      <h1>{destination.title}</h1>
      <p>{destination.how}</p>
      <div className={styles.value}>
        <label htmlFor="mail-account-code">Tu código</label>
        <textarea
          id="mail-account-code"
          ref={value}
          value={short ? `${code.slice(0, 5)} ${code.slice(5)}` : code}
          rows={short ? 1 : 2}
          readOnly
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div className={styles.actions}>
        <button className="button" type="button" onClick={() => copyCode(code)}>
          <Copy aria-hidden="true" size={18} /> Copiar código
        </button>
        <Link
          className="button button-outline"
          prefetch={false}
          href={type === "recuperar" ? recoveryLink(code) : destination.href}
        >
          {destination.next}
        </Link>
      </div>
      <p className={styles.hint}>
        También puedes seleccionar y copiar el código a mano.
      </p>
      <p className={styles.status} role="status">
        {message}
      </p>
    </>
  );
}
