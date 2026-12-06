import { BibliotecaXP } from "@/components/biblioteca-xp";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireReadingAccess } from "@/lib/reading-access";
import { getLevel, stories } from "@/lib/stories";
import { storyCatalogue } from "@/lib/story-catalogue";
import { getReadingDuration } from "@/lib/reading-duration";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mi biblioteca ilustrada",
  robots: { index: false, follow: false },
};
export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ nivel?: string; tiempo?: string }>;
}) {
  const { scope, kind } = await requireReadingAccess("biblioteca");
  const { nivel, tiempo } = await searchParams;
  const level = getLevel(nivel);
  const duration = getReadingDuration(tiempo);
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <BibliotecaXP
        key={scope + level + (duration ?? "")}
        adult={kind === "adult"}
        initialLevel={level}
        catalogue={storyCatalogue(stories)}
        duration={duration}
      />
    </ReadingWorkspace>
  );
}
