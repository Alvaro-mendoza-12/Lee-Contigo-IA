import type { Metadata } from "next";

export const siteName = "LeeContigo IA";
export const siteDescription =
  "Cuentos y pistas de comprensión para leer a tu ritmo, con una guía para familias y docentes.";
export const themeColor = "#245b48";
export const paperColor = "#fff8e7";

/** Public origin used to build absolute links in shared previews. */
export function siteUrl() {
  const candidates = [
    process.env.LEECONTIGO_APP_ORIGIN,
    process.env.VERCEL_PROJECT_PRODUCTION_URL &&
      "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  for (const candidate of candidates) {
    try {
      if (candidate) return new URL(candidate);
    } catch {
      // Ignore a malformed value and try the next source.
    }
  }
  return new URL("http://localhost:3000");
}

/**
 * Title and description for a page, repeated in the Open Graph and X cards so
 * a shared link previews this page and not the site in general. The image comes
 * from the nearest opengraph-image file.
 */
export function shareMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: path,
      siteName,
      locale: "es_PE",
      type: "website",
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
