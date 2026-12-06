import { notFound } from "next/navigation";
import { getStory, getLevel, stories } from "@/lib/stories";
import { Reader } from "@/components/reader";
import { GuardiaCuento } from "@/components/guardia-cuento";
import { getConversationMoment, getReadingGoal } from "@/lib/reading";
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
  searchParams: Promise<{
    nivel?: string;
    juntos?: string;
    objetivo?: string;
    tiempo?: string;
    conversar?: string;
  }>;
}) {
  const [{ id }, { nivel, juntos, objetivo, tiempo, conversar }] = await Promise.all([
    params,
    searchParams,
  ]);
  const { scope, kind } = await requireReadingAccess();
  const story = getStory(id);
  if (!story) notFound();
  const duration = getReadingDuration(tiempo);
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <GuardiaCuento storyId={story.id} level={getLevel(nivel)} duration={duration}>
        <Reader
          key={scope + id + getLevel(nivel) + (juntos ?? "") + (objetivo ?? "") + (duration ?? "")}
          story={story}
          initialLevel={getLevel(nivel)}
          accompanied={juntos === "1"}
          goal={getReadingGoal(objetivo)}
          duration={duration}
          conversationMoment={getConversationMoment(conversar)}
        />
      </GuardiaCuento>
    </ReadingWorkspace>
  );
}
