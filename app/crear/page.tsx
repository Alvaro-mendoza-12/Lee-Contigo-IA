import type { Metadata } from "next";
import { StoryCreator } from "@/components/story-creator";
import { requireReadingAccess } from "@/lib/reading-access";
import { StudentStoryStudio } from "@/components/student-story-studio";
import { ReadingWorkspace } from "@/components/reading-workspace";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Crea tu cuento con IA",
  description:
    "Imagina una historia, léela como un libro y descubre qué aprendiste.",
};

export default async function CreateStoryPage() {
  const { kind, scope } = await requireReadingAccess();
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      {kind === "student" ? (
        <StudentStoryStudio key={scope} scope={scope} />
      ) : (
        <StoryCreator />
      )}
    </ReadingWorkspace>
  );
}
