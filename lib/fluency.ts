import { z } from "zod";

// Repeated reading with a model is the best-supported fluency practice for
// ages 6-12 (Therrien 2004: ~0.75 on fluency). In Spanish, a transparent
// orthography, fluency rather than decoding is the main bottleneck. An adult
// marks the errors: speech recognition still fails often with children.

export const fluencyKey = "lee-contigo-fluidez-v1";
export const maxAttemptsPerText = 3;
const historyLimit = 60;

const attemptSchema = z.object({
  at: z.number().int().nonnegative(),
  storyId: z.string().max(80),
  level: z.enum(["paso", "reto"]),
  attempt: z.number().int().min(1).max(maxAttemptsPerText),
  seconds: z.number().positive().max(3600),
  words: z.number().int().positive().max(2000),
  errors: z.number().int().nonnegative().max(2000),
});
export type FluencyAttempt = z.infer<typeof attemptSchema>;

export function passageWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean);
}

/** Words correct per minute, the usual oral reading fluency measure. */
export function correctPerMinute({
  words,
  errors,
  seconds,
}: Pick<FluencyAttempt, "words" | "errors" | "seconds">) {
  if (!(seconds > 0) || words <= 0) return 0;
  return Math.round((Math.max(0, words - errors) / seconds) * 60);
}

export function accuracy({ words, errors }: Pick<FluencyAttempt, "words" | "errors">) {
  if (words <= 0) return 0;
  return Math.round((Math.max(0, words - Math.min(errors, words)) / words) * 100);
}

/**
 * Compares the latest attempt with the first one on the same text. It speaks
 * about the reader's own progress only: Spanish norms by grade are scarce and
 * differ between countries, so the tool never labels a child.
 */
export function progressMessage(attempts: FluencyAttempt[]) {
  if (attempts.length < 2) return null;
  const first = correctPerMinute(attempts[0]);
  const last = correctPerMinute(attempts[attempts.length - 1]);
  const gain = last - first;
  if (gain > 0)
    return `Leíste ${gain} ${gain === 1 ? "palabra" : "palabras"} correctas más por minuto que la primera vez.`;
  if (gain === 0)
    return "Mantuviste el ritmo. Fíjense ahora en leer con la entonación de un cuentista.";
  return "Esta vez fue más despacio, y está bien: leer con cuidado también es avanzar.";
}

export function readHistory(raw: string | null): FluencyAttempt[] {
  if (!raw) return [];
  try {
    const parsed = z.array(attemptSchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.slice(-historyLimit) : [];
  } catch {
    return [];
  }
}

export function appendHistory(history: FluencyAttempt[], attempt: FluencyAttempt) {
  return [...history, attemptSchema.parse(attempt)].slice(-historyLimit);
}
