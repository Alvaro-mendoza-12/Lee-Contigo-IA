import { readingStorageKey, readingStorageScope } from "./reading-storage";
import type { Level } from "./story-metadata";

const progressKey = "lee-contigo-practicas-v1";
const progressEvent = "leecontigo:practice-progress";
const validScope = /^[a-f0-9]{64}$/;
const validId = /^[a-z0-9][a-z0-9:_-]{0,159}$/;

export function cataloguePracticeId(storyId: string, level: Level) {
  return `cuento:${storyId}:${level}`;
}

function keyFor(scope: string, id: string) {
  return validScope.test(scope) && validId.test(id)
    ? `${readingStorageKey(progressKey, scope)}:${id}`
    : null;
}

function validStep(step: number) {
  return Number.isInteger(step) && step >= 0 && step <= 30;
}

export function readPracticeProgress(scope: string, id: string) {
  const key = keyFor(scope, id);
  if (!key) return 0;
  try {
    const step = Number(localStorage.getItem(key));
    return validStep(step) ? step : 0;
  } catch {
    return 0;
  }
}

export function writePracticeProgress(scope: string, id: string, step: number) {
  const key = keyFor(scope, id);
  if (!key || !validStep(step)) return false;
  try {
    if (step === 0) localStorage.removeItem(key);
    else
      localStorage.setItem(
        key,
        String(Math.max(step, readPracticeProgress(scope, id))),
      );
    window.dispatchEvent(new Event(progressEvent));
    return true;
  } catch {
    return false;
  }
}

export function clearPracticeProgress(scope = readingStorageScope()) {
  if (!validScope.test(scope)) return;
  const prefix = `${readingStorageKey(progressKey, scope)}:`;
  try {
    for (let index = localStorage.length - 1; index >= 0; index--) {
      const key = localStorage.key(index);
      if (key?.startsWith(prefix)) localStorage.removeItem(key);
    }
    window.dispatchEvent(new Event(progressEvent));
  } catch {
    // If browser storage is blocked there may be no progress to clear.
  }
}

export function subscribeToPracticeProgress(update: () => void) {
  window.addEventListener(progressEvent, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(progressEvent, update);
    window.removeEventListener("storage", update);
  };
}
