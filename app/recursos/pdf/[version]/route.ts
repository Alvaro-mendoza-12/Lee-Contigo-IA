import { readFile } from "node:fs/promises";
import { join } from "node:path";
import manifest from "pdfjs-dist/package.json";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ version: manifest.version }];
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ version: string }> },
) {
  if ((await params).version !== manifest.version)
    return new Response(null, { status: 404 });
  const worker = await readFile(
    join(
      process.cwd(),
      "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    ),
  );
  return new Response(worker, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
