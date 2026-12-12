import { getStory, stories } from "@/lib/stories";
import { ogCard, ogContentType, ogPicture, ogSize, sharedCover, storyPicture } from "@/lib/og-card";

export const alt = "Un cuento de LeeContigo IA";
export const size = ogSize;
export const contentType = ogContentType;

// One card per story, rendered at build time.
export function generateStaticParams() {
  return stories.map((story) => ({ id: story.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const story = getStory(id);
  return ogCard({
    eyebrow: story ? "Cuento · " + story.minutes + " min · " + story.theme : "Cuento",
    title: story?.title ?? "Un cuento de LeeContigo",
    subtitle: story?.subtitle ?? "Lee a tu ritmo, con pistas y preguntas.",
    picture: story ? await storyPicture(story.art) : await ogPicture(sharedCover),
  });
}
