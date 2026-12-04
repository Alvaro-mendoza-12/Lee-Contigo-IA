"use client";

import { useEffect, useRef } from "react";

export function ReaderAliasInput({ focusOnOpen }: { focusOnOpen: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focusOnOpen) return;
    const request = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(request);
  }, [focusOnOpen]);

  return (
    <input
      ref={input}
      id="alias-del-lector"
      autoFocus={focusOnOpen}
      name="alias"
      placeholder="Por ejemplo, Colibrí"
      minLength={2}
      maxLength={32}
      autoComplete="off"
      required
    />
  );
}
