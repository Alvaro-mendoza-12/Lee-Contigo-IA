import type { Support } from "./weekly-plan";

type Observed = Support | null | undefined;

const supportOrder: Record<Support, number> = {
  en_proceso: 0,
  juntos: 1,
  independiente: 2,
};

export const observationFocusLabels = {
  localizar: "Encontrar la pista",
  explicar: "Explicar la relación",
  aplicar: "Probar con otro texto",
  observar: "Completar la observación",
};

export type ObservationFocus = keyof typeof observationFocusLabels;

export function observationFocus(
  location: Observed,
  explanation: Observed,
): ObservationFocus {
  if (!location) return "observar";
  if (location !== "independiente") return "localizar";
  if (!explanation) return "observar";
  return explanation === "independiente" ? "aplicar" : "explicar";
}

export function compareObservedSupport(before: Observed, after: Observed) {
  if (!before || !after) return null;
  const difference = supportOrder[after] - supportOrder[before];
  if (difference > 0) return "Necesitó menos apoyo";
  if (difference < 0) return "Necesitó más apoyo";
  return "Mismo nivel de apoyo";
}

export function nextFollowUpPractice(
  location: Observed,
  explanation: Observed,
) {
  if (!location && !explanation) return null;
  if (!location) {
    return "Pídele que señale la frase que le ayudó. Observa si la encuentra por su cuenta.";
  }
  if (location !== "independiente") {
    return "Relean un párrafo corto. Pídele que elija qué frase aporta un dato para responder y espera a que la señale.";
  }
  if (explanation !== "independiente") {
    return "Una vez marcada la frase, pídele que complete «Esta parte apoya mi respuesta porque…». Escucha qué relación encuentra.";
  }
  return "Prueben con otro texto de dificultad parecida. Pídele que encuentre una pista y explique cómo apoya su respuesta.";
}
