import { BibliotecaXP } from "@/components/biblioteca-xp";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireReadingAccess } from "@/lib/reading-access";
import { getLevel, stories } from "@/lib/stories";
import { storyCatalogue } from "@/lib/story-catalogue";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mi biblioteca ilustrada",
  robots: { index: false, follow: false },
};
export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ nivel?: string }>;
}) {
  const { scope, kind } = await requireReadingAccess("biblioteca");
  const { nivel } = await searchParams;
  const level = getLevel(nivel);
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <BibliotecaXP
        key={scope + level}
        adult={kind === "adult"}
        initialLevel={level}
        catalogue={storyCatalogue(stories)}
      />
    </ReadingWorkspace>
  );
}
