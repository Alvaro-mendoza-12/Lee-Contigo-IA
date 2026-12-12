import { BibliotecaXP } from "@/components/biblioteca-xp";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { localScope as scope } from "@/lib/reading-storage";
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

  const { nivel, tiempo } = await searchParams;
  const level = getLevel(nivel);
  const duration = getReadingDuration(tiempo);
  return (
    <ReadingWorkspace scope={scope} >
      <BibliotecaXP
        key={scope + level + (duration ?? "")}
        adult={true}
        initialLevel={level}
        catalogue={storyCatalogue(stories)}
        duration={duration}
      />
    </ReadingWorkspace>
  );
}
