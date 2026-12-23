import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Archive, Home, Menu, Plus, X } from 'lucide-react';
import { KolamDiamondMark } from './KolamMotif';

interface NavbarProps {
  onAddKolam: () => void;
}

const NAV_ITEMS = [
  { id: 'home', label: 'Home', href: '#home', icon: Home },
  { id: 'margazhi', label: 'Margazhi Collections', href: '#margazhi', icon: Archive },
] as const;

export const Navbar: React.FC<NavbarProps> = ({ onAddKolam }) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('home');

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 28);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (!sections.length || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.3, 0.6] }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    id: string,
    closeMobile = false
  ) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setActiveSection(id);
    if (closeMobile) {
      setMobileOpen(false);
      // Wait a frame so drawer layout settles before scrolling cleanly to anchor
      requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.history.replaceState(null, '', `#${id}`);
      });
    } else {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen]);

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container-wide nav-inner">
        <a
          href="#home"
          className="brand-link"
          aria-label="Rajiyin Kaivannam Home"
          onClick={(e) => handleNavClick(e, 'home', mobileOpen)}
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
              const isActive = activeSection === item.id;
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`nav-link ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'location' : undefined}
                    onClick={(e) => handleNavClick(e, item.id)}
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
                  const isActive = activeSection === item.id;
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        className={`mobile-nav-link ${isActive ? 'is-active' : ''}`}
                        aria-current={isActive ? 'location' : undefined}
                        onClick={(e) => handleNavClick(e, item.id, true)}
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
