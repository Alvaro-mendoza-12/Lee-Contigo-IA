import { readingStorageKey, readingStorageScope } from "./reading-storage";

export const sequenceStoryCount = 3;
const progressKey = "lee-contigo-secuencia-v1";
const progressEvent = "leecontigo:sequence-progress";

export function readSequenceProgress(scope: string) {
  try {
    const stored = Number(
      localStorage.getItem(readingStorageKey(progressKey, scope)),
    );
    return Number.isInteger(stored) &&
      stored >= 0 &&
      stored <= sequenceStoryCount
      ? stored
      : 0;
  } catch {
    return 0;
  }
}

export function writeSequenceProgress(
  completed: number,
  scope = readingStorageScope(),
) {
  if (!/^[a-f0-9]{64}$/.test(scope)) return false;
  try {
    const key = readingStorageKey(progressKey, scope);
    if (completed === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, String(completed));
    window.dispatchEvent(new Event(progressEvent));
    return true;
  } catch {
    return false;
  }
}

export function subscribeToSequenceProgress(update: () => void) {
  window.addEventListener(progressEvent, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(progressEvent, update);
    window.removeEventListener("storage", update);
  };
}
