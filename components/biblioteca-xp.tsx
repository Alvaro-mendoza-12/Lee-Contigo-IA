"use client";
import { useEffect, useState } from "react";
import type { Level } from "@/lib/stories";
import {
  EVENTO_XP,
  NIVELES,
  cuentosBloqueados,
  cuentosLeidos,
  modoDemo,
  nivelActual,
} from "@/lib/progreso";
import { Library } from "./library";
import { BarraXP } from "./barra-xp";
import type { StoryLocks } from "./story-shelf-row";
import type { CatalogueStory } from "@/lib/story-catalogue";

// Empieza con los candados del nivel 1 para no mostrar un cuento abierto por error.
export function BibliotecaXP({
  initialLevel,
  catalogue,
  adult = true,
}: {
  initialLevel: Level;
  catalogue: CatalogueStory[];
  adult?: boolean;
}) {
  const [candados, setCandados] = useState<StoryLocks>(() =>
    cuentosBloqueados(1),
  );
  const [leidos, setLeidos] = useState<ReadonlySet<string>>(() => new Set());
  const [nivel, setNivel] = useState<string>(NIVELES[0].titulo);

  useEffect(() => {
    const actualizar = () => {
      const actual = nivelActual();
      setCandados(modoDemo() ? {} : cuentosBloqueados(actual.numero));
      setNivel(actual.titulo);
      setLeidos(cuentosLeidos());
    };
    actualizar();
    window.addEventListener(EVENTO_XP, actualizar);
    return () => window.removeEventListener(EVENTO_XP, actualizar);
  }, []);

  return (
    <Library
      initialLevel={initialLevel}
      adult={adult}
      catalogue={catalogue}
      experienceBar={<BarraXP mostrarRecorrido />}
      readerLevel={nivel}
      lockedStories={candados}
      readStories={leidos}
    />
  );
}
