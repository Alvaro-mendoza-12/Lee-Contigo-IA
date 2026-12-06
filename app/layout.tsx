import type { Metadata } from "next";
import { Suspense } from "react";
import { Nunito_Sans } from "next/font/google";
import { Header, Footer } from "@/components/shell";
import { Tutorial } from "@/components/tutorial";
import { AvisoNivel } from "@/components/aviso-nivel";
import { CelebracionXP } from "@/components/celebracion-xp";
import "./globals.css";
import "./book.css";
import "./child-ux.css";
import "./child-minimal.css";
import "./reading-help.css";
import "./workshop.css";
import "./kids.css";
import "./section-backgrounds.css";
import "./story-shelves.css";
import "./inicio.css";
import "./lector.css";
const nunito = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});
export const metadata: Metadata = {
  title: {
    default: "LeeContigo IA · Un mundo en cada historia",
    template: "%s · LeeContigo IA",
  },
  description:
    "Cuentos y pistas de comprensión para leer a tu ritmo, con una guía para familias y docentes.",
  applicationName: "LeeContigo IA",
  robots: { index: true, follow: true },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" data-scroll-behavior="smooth">
      <body className={nunito.variable}>
        <a className="skip-link" href="#contenido">
          Saltar al contenido
        </a>
        <Header />
        <main id="contenido">{children}</main>
        <Footer />
        <Suspense>
          <Tutorial />
        </Suspense>
        <AvisoNivel />
        <CelebracionXP />
      </body>
    </html>
  );
}
