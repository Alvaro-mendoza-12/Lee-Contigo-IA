import { notFound } from "next/navigation";
import { getStory, getLevel } from "@/lib/stories";
import { Practice } from "@/components/practice";
import { GuardiaCuento } from "@/components/guardia-cuento";
import { requireReadingAccess } from "@/lib/reading-access";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { getReadingActivity } from "@/lib/reading-activity";
export const dynamic = "force-dynamic";
export const metadata = { title: "Explora lo que leíste" };
export default async function PracticePage({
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
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <GuardiaCuento storyId={story.id} level={level}>
        <Practice
          key={`${scope}:${id}:${level}`}
          scope={scope}
          story={story}
          level={level}
          activity={activity}
        />
      </GuardiaCuento>
    </ReadingWorkspace>
  );
}
