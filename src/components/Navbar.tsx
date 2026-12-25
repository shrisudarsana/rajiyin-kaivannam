import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Compass, Heart, Home, Menu, Plus, X } from 'lucide-react';
import type { PublicRoute } from '../lib/router';
import { KolamDiamondMark } from './KolamMotif';

interface NavbarProps {
  currentRoute: PublicRoute;
  onNavigate: (route: PublicRoute) => void;
  onAddKolam: () => void;
}

const NAV_ITEMS = [
  { route: '/' as PublicRoute, label: 'Home', icon: Home },
  { route: '/explore' as PublicRoute, label: 'Explore', icon: Compass },
  { route: '/dedication' as PublicRoute, label: 'Dedication', icon: Heart },
] as const;

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  onNavigate,
  onAddKolam,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 28);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen]);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    route: PublicRoute,
    closeMobile = false
  ) => {
    e.preventDefault();
    if (closeMobile) {
      setMobileOpen(false);
      requestAnimationFrame(() => onNavigate(route));
    } else {
      onNavigate(route);
    }
  };

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container-wide nav-inner">
        <a
          href="/"
          className="brand-link"
          aria-label="Rajiyin Kaivannam Home"
          onClick={(e) => handleLinkClick(e, '/', mobileOpen)}
        >
          <span className="brand-mark" aria-hidden="true">
            <KolamDiamondMark size={18} />
          </span>
          <span className="brand-text">
            <span className="brand-tamil tamil-text">ராஜியின் கைவண்ணம்</span>
            <span className="brand-english">RAJIYIN KAIVANNAM</span>
          </span>
        </a>

        <nav className="nav-desktop" aria-label="Primary navigation">
          <ul className="nav-list">
            {NAV_ITEMS.map((item) => {
              const isActive = currentRoute === item.route;
              const Icon = item.icon;
              return (
                <li key={item.route}>
                  <a
                    href={item.route}
                    className={`nav-link ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) => handleLinkClick(e, item.route)}
                  >
                    <Icon size={14} strokeWidth={1.7} aria-hidden="true" className="nav-icon" />
                    <span>{item.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="add-kolam-btn"
            onClick={onAddKolam}
            aria-label="Open Curator Studio to add a kolam"
          >
            <Plus size={14} strokeWidth={2} />
            <span>Add Kolam</span>
          </button>

          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X size={22} strokeWidth={1.6} /> : <Menu size={22} strokeWidth={1.6} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            className="mobile-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="container mobile-drawer-inner">
              <ul className="mobile-nav-list">
                {NAV_ITEMS.map((item) => {
                  const isActive = currentRoute === item.route;
                  const Icon = item.icon;
                  return (
                    <li key={item.route}>
                      <a
                        href={item.route}
                        className={`mobile-nav-link ${isActive ? 'is-active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={(e) => handleLinkClick(e, item.route, true)}
                      >
                        <Icon
                          size={18}
                          strokeWidth={1.6}
                          aria-hidden="true"
                          className="mobile-nav-icon"
                        />
                        <span>{item.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                className="add-kolam-btn mobile-add-btn"
                onClick={() => {
                  setMobileOpen(false);
                  onAddKolam();
                }}
              >
                <Plus size={14} strokeWidth={2} />
                <span>Add Kolam</span>
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
