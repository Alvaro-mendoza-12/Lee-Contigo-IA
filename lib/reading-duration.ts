export const readingDurations = [3, 5, 10] as const;
export type ReadingDuration = (typeof readingDurations)[number];

export function getReadingDuration(value: unknown) {
  return readingDurations.find((minutes) => String(minutes) === value);
}
