import { notFound } from "next/navigation";
import { getStory, getLevel, stories } from "@/lib/stories";
import { Reader } from "@/components/reader";
import { GuardiaCuento } from "@/components/guardia-cuento";
import { getReadingActivity } from "@/lib/reading-activity";
import { requireReadingAccess } from "@/lib/reading-access";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { getReadingDuration } from "@/lib/reading-duration";
export const dynamic = "force-dynamic";
export function generateStaticParams() {
  return stories.map((story) => ({ id: story.id }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return { title: getStory(id)?.title ?? "Historia no encontrada" };
}
export default async function StoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { scope, kind } = await requireReadingAccess();
  const story = getStory(id);
  if (!story) notFound();
  const level = getLevel(query.nivel);
  const activity = getReadingActivity(query, kind === "adult");
  const duration = getReadingDuration(query.tiempo);
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <GuardiaCuento storyId={story.id} level={level} duration={duration}>
        <Reader
          key={`${scope}:${id}:${level}:${duration ?? ""}`}
          scope={scope}
          story={story}
          initialLevel={level}
          activity={activity}
          duration={duration}
          fromPractice={query.desde === "practica"}
        />
      </GuardiaCuento>
    </ReadingWorkspace>
  );
}
