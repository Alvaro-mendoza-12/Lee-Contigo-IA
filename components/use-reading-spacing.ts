"use client";

import { useCallback, useEffect, useState } from "react";

export const readingSpacingKey = "lee-contigo-reading-spacing-v1";
const spacingEvent = "lee-contigo:reading-spacing";

// Wider letter and word spacing helps many early and struggling readers
// (Zorzi et al., PNAS 2012). The choice lives on <html> so every reading
// surface, including the hidden element that measures pages, uses it.
function apply(wide: boolean) {
  if (wide) document.documentElement.dataset.readingSpacing = "amplio";
  else delete document.documentElement.dataset.readingSpacing;
}

export function useReadingSpacing() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    function read() {
      let stored = false;
      try {
        stored = localStorage.getItem(readingSpacingKey) === "amplio";
      } catch {
        // Reading stays available when storage is restricted.
      }
      setWide(stored);
      apply(stored);
    }
    function synchronize(event: Event) {
      if (event instanceof StorageEvent && event.key !== readingSpacingKey)
        return;
      if (event instanceof CustomEvent) {
        setWide(event.detail === true);
        return;
      }
      read();
    }
    read();
    window.addEventListener("storage", synchronize);
    window.addEventListener(spacingEvent, synchronize);
    return () => {
      window.removeEventListener("storage", synchronize);
      window.removeEventListener(spacingEvent, synchronize);
    };
  }, []);
  const change = useCallback((next: boolean) => {
    setWide(next);
    apply(next);
    try {
      if (next) localStorage.setItem(readingSpacingKey, "amplio");
      else localStorage.removeItem(readingSpacingKey);
    } catch {
      // The preference is optional and contains no personal information.
    }
    window.dispatchEvent(new CustomEvent(spacingEvent, { detail: next }));
  }, []);
  return [wide, change] as const;
}
