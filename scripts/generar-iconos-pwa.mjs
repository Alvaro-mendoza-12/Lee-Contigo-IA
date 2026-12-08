// Generates the installable-app icons from app/icon.svg. Run after changing the
// logo: node scripts/generar-iconos-pwa.mjs
import { mkdirSync, readFileSync } from "node:fs";
import sharp from "sharp";

const brand = "#245b48";
const svg = readFileSync("app/icon.svg");
mkdirSync("public/icons", { recursive: true });

async function plain(size, file) {
  await sharp(svg, { density: 1024 }).resize(size, size).png().toFile(file);
}

// Maskable icons are cropped to a circle or squircle by the launcher: keep the
// book inside the central 80 % safe zone on a full-bleed brand background.
async function maskable(size, file) {
  const inner = Math.round(size * 0.72);
  const logo = await sharp(svg, { density: 1024 }).resize(inner, inner).png().toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: brand },
  })
    .composite([{ input: logo, gravity: "centre" }])
    .png()
    .toFile(file);
}

await plain(192, "public/icons/icono-192.png");
await plain(512, "public/icons/icono-512.png");
await maskable(512, "public/icons/icono-maskable-512.png");
// iOS ignores the manifest icons and rounds this square itself.
await maskable(180, "app/apple-icon.png");
console.log("Iconos generados en public/icons y app/apple-icon.png");
