import { siteUrl } from "@/lib/site";
import type { Metadata } from "next";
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
import "./reader-theme.css";
import "./v2.css";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
const nunito = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: "LeeContigo IA · Un mundo en cada historia",
    template: "%s · LeeContigo IA",
  },
  description:
    "Un espacio tranquilo para leer, descubrir y practicar la comprensión con pistas a tu ritmo. Sin cuentas ni registros.",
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
        <main data-student-area="" id="contenido">
          {children}
        </main>
        <Footer />
        <ServiceWorkerRegistration />
        <Tutorial />
        <AvisoNivel />
        <CelebracionXP />
      </body>
    </html>
  );
}
