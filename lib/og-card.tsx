import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

// Cover art per story `art` variant. Atlases hold a 2×2 grid of scenes: the
// card shows the first one. Variants drawn in code use the shared cover.
const storyArt: Record<string, { file: string; grid?: number }> = {
  night: { file: "bosque-luciernaga.png" },
  seed: { file: "semilla-ventana.png" },
  lighthouse: { file: "tortuga-faro-escenas.png", grid: 2 },
  kite: { file: "cometa-escenas.png", grid: 2 },
  tracks: { file: "sendero-libro-4.png", grid: 2 },
  mail: { file: "buzon-libro-4.png", grid: 2 },
  bridge: { file: "puente-libro-4.png", grid: 2 },
  cloud: { file: "nube-libro-4.png", grid: 2 },
  drum: { file: "tambor-libro-4.png", grid: 2 },
  soundmap: { file: "mapa-libro-4.png", grid: 2 },
  bread: { file: "pan-libro-4.png", grid: 2 },
  sea: { file: "mar-libro-4.png", grid: 2 },
};
export const sharedCover = "portada-lectura-compartida.webp";

/** A square PNG data URL of a public image, cropped to its first scene. */
export async function ogPicture(file: string, grid?: number) {
  const input = await readFile(join(process.cwd(), "public", "images", file));
  const meta = await sharp(input).metadata();
  const scene =
    grid && meta.width && meta.height
      ? sharp(input).extract({
          left: 0,
          top: 0,
          width: Math.floor(meta.width / grid),
          height: Math.floor(meta.height / grid),
        })
      : sharp(input);
  const png = await scene.resize(520, 520, { fit: "cover" }).png().toBuffer();
  return "data:image/png;base64," + png.toString("base64");
}

export function storyPicture(art: string) {
  const entry = storyArt[art];
  return entry ? ogPicture(entry.file, entry.grid) : ogPicture(sharedCover);
}

async function logo() {
  const svg = await readFile(join(process.cwd(), "app", "icon.svg"));
  return "data:image/svg+xml;base64," + svg.toString("base64");
}

export async function ogCard({
  eyebrow,
  title,
  subtitle,
  picture,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  picture: string;
}) {
  const mark = await logo();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 48,
          padding: "56px 64px",
          background: "linear-gradient(135deg, #fff8e7 0%, #f3efff 100%)",
          color: "#2b2140",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
            height: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser */}
            <img src={mark} width={68} height={68} alt="" />
            <span style={{ fontSize: 36, fontWeight: 700, color: "#245b48" }}>
              LeeContigo IA
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <span style={{ fontSize: 28, color: "#8a5a12", fontWeight: 700 }}>
              {eyebrow}
            </span>
            <span style={{ fontSize: title.length > 34 ? 58 : 70, fontWeight: 800, lineHeight: 1.05 }}>
              {title}
            </span>
            <span style={{ fontSize: 32, color: "#4b4560", lineHeight: 1.3 }}>
              {subtitle}
            </span>
          </div>
          <span style={{ fontSize: 24, color: "#245b48", fontWeight: 700 }}>
            Lectura acompañada para niñas y niños de 6 a 12 años
          </span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser */}
        <img
          src={picture}
          width={460}
          height={460}
          alt=""
          style={{ borderRadius: 40, border: "10px solid #ffffff", boxShadow: "0 18px 40px rgba(53,37,96,0.25)" }}
        />
      </div>
    ),
    { ...ogSize },
  );
}
