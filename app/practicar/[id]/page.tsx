import { notFound } from "next/navigation";
import { getStory, getLevel } from "@/lib/stories";
import { Practice } from "@/components/practice";
import { GuardiaCuento } from "@/components/guardia-cuento";
import { requireReadingAccess } from "@/lib/reading-access";
import { ReadingWorkspace } from "@/components/reading-workspace";
export const dynamic = "force-dynamic";
export const metadata = { title: "Explora lo que leíste" };
export default async function PracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nivel?: string }>;
}) {
  const [{ id }, { nivel }] = await Promise.all([params, searchParams]);
  const { scope, kind } = await requireReadingAccess();
  const story = getStory(id);
  if (!story) notFound();
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <GuardiaCuento storyId={story.id} level={getLevel(nivel)}>
        <Practice
          key={id + getLevel(nivel)}
          story={story}
          level={getLevel(nivel)}
        />
      </GuardiaCuento>
    </ReadingWorkspace>
  );
}
