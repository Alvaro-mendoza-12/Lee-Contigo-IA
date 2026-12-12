import type { ReadingDuration } from "./reading-duration";
import { readingStorageKey, readingStorageScope } from "./reading-storage";

export type ReadingClock =
  | { status: "running"; deadline: number }
  | { status: "paused"; remaining: number }
  | { status: "done" }
  | { status: "dismissed" };

function timerKey() {
  const scope = readingStorageScope();
  if (!scope || scope === "sin-identidad") return;
  return readingStorageKey("lee-contigo-reloj-v1", scope);
}

export function readReadingClock(
  storyId: string,
  duration: ReadingDuration,
): ReadingClock | undefined {
  const key = timerKey();
  if (!key) return;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (saved?.storyId !== storyId || saved.duration !== duration) return;

    const clock = saved.clock as ReadingClock | undefined;
    const total = duration * 60_000;
    switch (clock?.status) {
      case "running":
        if (
          Number.isFinite(clock.deadline) &&
          clock.deadline > 0 &&
          clock.deadline <= Date.now() + total
        )
          return clock;
        break;
      case "paused":
        if (
          Number.isFinite(clock.remaining) &&
          clock.remaining > 0 &&
          clock.remaining <= total
        )
          return clock;
        break;
      case "done":
      case "dismissed":
        return clock;
    }
  } catch {
    // Reading still works when browser storage is unavailable.
  }
}

export function saveReadingClock(
  storyId: string,
  duration: ReadingDuration,
  clock: ReadingClock,
) {
  const key = timerKey();
  if (!key) return;
  try {
    sessionStorage.setItem(key, JSON.stringify({ storyId, duration, clock }));
  } catch {
    // The clock can still run in the open reader.
  }
}

export function clearReadingClock() {
  const key = timerKey();
  if (!key) return;
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Opening a book does not depend on browser storage.
  }
}
