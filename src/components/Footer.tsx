import React from 'react';
import { Compass, Heart, Home } from 'lucide-react';
import type { PublicRoute } from '../lib/router';
import { KolamDiamondMark, KolamDivider } from './KolamMotif';

interface FooterProps {
  onNavigate: (route: PublicRoute) => void;
}

const FOOTER_LINKS = [
  { route: '/' as PublicRoute, label: 'Home', icon: Home },
  { route: '/explore' as PublicRoute, label: 'Explore', icon: Compass },
  { route: '/dedication' as PublicRoute, label: 'Dedication', icon: Heart },
] as const;

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, route: PublicRoute) => {
    e.preventDefault();
    onNavigate(route);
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
                key={link.route}
                href={link.route}
                className="footer-link"
                onClick={(e) => handleLinkClick(e, link.route)}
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
