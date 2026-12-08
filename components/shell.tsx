import Link from "next/link";
import { BookOpen, Leaf } from "lucide-react";
import { PrimaryNavigation } from "./primary-navigation";
import { FooterLinks } from "./footer-links";
export function Logo() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <BookOpen size={25} strokeWidth={1.8} />
        <Leaf className="brand-leaf" size={13} />
      </span>
      <span>
        LeeContigo<span className="brand-ai"> IA</span>
      </span>
    </span>
  );
}
export function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" aria-label="LeeContigo IA, inicio">
          <Logo />
        </Link>
        <PrimaryNavigation />
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <Logo />
        <FooterLinks />
      </div>
      <p className="footer-note">LeeContigo · Beta de lectura acompañada</p>
    </footer>
  );
}
