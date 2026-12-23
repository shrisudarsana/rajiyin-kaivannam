import React from 'react';
import { Archive, Home } from 'lucide-react';
import { KolamDiamondMark, KolamDivider } from './KolamMotif';

const FOOTER_LINKS = [
  { id: 'home', label: 'Home', href: '#home', icon: Home },
  { id: 'margazhi', label: 'Margazhi Collections', href: '#margazhi', icon: Archive },
] as const;

export const Footer: React.FC = () => {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.history.replaceState(null, '', `#${id}`);
  };

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <KolamDivider tone="light" className="footer-top-divider" />

        <div className="footer-brand">
          <KolamDiamondMark size={20} className="footer-crest" />
          <p className="footer-tamil tamil-text">ராஜியின் கைவண்ணம்</p>
          <p className="footer-english">RAJIYIN KAIVANNAM</p>
        </div>

        <p className="footer-dedication">
          Dedicated with love to Raji — may every petal, colour, and morning memory
          gathered here endure through generations.
        </p>

        <nav className="footer-nav" aria-label="Footer navigation">
          {FOOTER_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <a
                key={link.href}
                href={link.href}
                className="footer-link"
                onClick={(e) => handleLinkClick(e, link.id)}
              >
                <Icon size={13} strokeWidth={1.7} aria-hidden="true" />
                <span>{link.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="footer-bottom">
          <p className="footer-note">
            Every photograph on this website is an original, unaltered kolam creation.
          </p>
        </div>
      </div>
    </footer>
  );
};
