import type { Level, Story } from "./stories.ts";
import type { ReadingPlace } from "./reading-place.ts";

export type CatalogueStory = Pick<
  Story,
  "id" | "title" | "category" | "shelf" | "art" | "minutes"
> & {
  pageWordCounts: Record<Level, number[]>;
};

export function latestCataloguePlace(
  stories: readonly CatalogueStory[],
  places: readonly ReadingPlace[],
  lockedStories?: Readonly<Partial<Record<string, string>>>,
  challengeUnlocked = true,
) {
  return places.find((place) => {
    if (
      place.source !== "catalogue" ||
      (place.paragraph === 0 && place.word === 0) ||
      lockedStories?.[place.id] ||
      (place.level === "reto" && !challengeUnlocked)
    )
      return false;
    const words = stories.find((story) => story.id === place.id)
      ?.pageWordCounts[place.level][place.paragraph];
    return words !== undefined && place.word < words;
  });
}

/** The shelf needs covers and page lengths, not the stories and their answers. */
export function storyCatalogue(stories: readonly Story[]): CatalogueStory[] {
  return stories.map(
    ({ id, title, category, shelf, art, minutes, versions }) => ({
      id,
      title,
      category,
      shelf,
      art,
      minutes,
      pageWordCounts: {
        paso: versions.paso.paragraphs.map(
          (text) => text.trim().split(/\s+/).filter(Boolean).length,
        ),
        reto: versions.reto.paragraphs.map(
          (text) => text.trim().split(/\s+/).filter(Boolean).length,
        ),
      },
    }),
  );
}
