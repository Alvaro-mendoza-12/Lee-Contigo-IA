import type { Metadata, Viewport } from "next";
import { Nunito_Sans } from "next/font/google";
import { Header, Footer } from "@/components/shell";
import { Tutorial } from "@/components/tutorial";
import { AvisoNivel } from "@/components/aviso-nivel";
import { CelebracionXP } from "@/components/celebracion-xp";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { siteDescription, siteName, siteUrl, themeColor } from "@/lib/site";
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
const nunito = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});
const defaultTitle = "LeeContigo IA · Un mundo en cada historia";
export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: defaultTitle,
    template: "%s · LeeContigo IA",
  },
  description: siteDescription,
  applicationName: siteName,
  robots: { index: true, follow: true },
  // Shared links get a card with the logo and an illustration; pages worth
  // sharing override title, description and image.
  openGraph: {
    title: defaultTitle,
    description: siteDescription,
    siteName,
    locale: "es_PE",
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description: siteDescription,
  },
  appleWebApp: { capable: true, title: "LeeContigo", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = {
  themeColor,
  colorScheme: "light",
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
        <Tutorial />
        <AvisoNivel />
        <CelebracionXP />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
