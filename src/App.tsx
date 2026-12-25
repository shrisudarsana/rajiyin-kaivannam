import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { KOLAM_ARTWORKS, KolamArtwork } from './data/kolams';
import { getRouteTitle, normalizeRoute, PublicRoute } from './lib/router';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { MargazhiTimeline } from './components/MargazhiTimeline';
import { DedicationSection } from './components/DedicationSection';
import { Footer } from './components/Footer';
import { LightboxModal } from './components/LightboxModal';
import { AdminPortal } from './components/admin/AdminPortal';

const PAGE_EASE = [0.22, 1, 0.36, 1] as const;

export const App: React.FC = () => {
  const [route, setRoute] = useState<PublicRoute>(() => {
    if (typeof window === 'undefined') return '/';
    return normalizeRoute(window.location.pathname);
  });
  const [selectedArtworkId, setSelectedArtworkId] = useState<string | null>(null);
  const [adminOpen, setAdminOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash === '#admin';
  });

  useEffect(() => {
    document.title = adminOpen
      ? 'Curator Studio — ராஜியின் கைவண்ணம்'
      : getRouteTitle(route);
  }, [route, adminOpen]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
      setAdminOpen(window.location.hash === '#admin');
      setSelectedArtworkId(null);
      window.scrollTo(0, 0);
    };
    const handleHashChange = () => {
      setAdminOpen(window.location.hash === '#admin');
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  const navigate = useCallback((nextRoute: PublicRoute) => {
    const normalized = normalizeRoute(nextRoute);
    setSelectedArtworkId(null);
    setAdminOpen(false);
    setRoute(normalized);

    if (typeof window !== 'undefined') {
      if (window.location.pathname !== normalized || window.location.hash) {
        window.history.pushState(null, '', normalized);
      }
      window.scrollTo(0, 0);
    }
  }, []);

  const openAdminPortal = useCallback(() => {
    setSelectedArtworkId(null);
    setAdminOpen(true);
    if (typeof window !== 'undefined' && window.location.hash !== '#admin') {
      window.history.pushState(null, '', `${window.location.pathname}#admin`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const closeAdminPortal = useCallback(() => {
    setAdminOpen(false);
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      window.history.pushState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectedIndex = KOLAM_ARTWORKS.findIndex((item) => item.id === selectedArtworkId);
  const selectedArtwork: KolamArtwork | null =
    selectedIndex >= 0 ? KOLAM_ARTWORKS[selectedIndex] : null;

  const handleSelectArtwork = useCallback((artwork: KolamArtwork) => {
    setSelectedArtworkId(artwork.id);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setSelectedArtworkId(null);
  }, []);

  const handlePrevArtwork = useCallback(() => {
    setSelectedArtworkId((prevId) => {
      const idx = KOLAM_ARTWORKS.findIndex((item) => item.id === prevId);
      const nextIdx = idx <= 0 ? KOLAM_ARTWORKS.length - 1 : idx - 1;
      return KOLAM_ARTWORKS[nextIdx].id;
    });
  }, []);

  const handleNextArtwork = useCallback(() => {
    setSelectedArtworkId((prevId) => {
      const idx = KOLAM_ARTWORKS.findIndex((item) => item.id === prevId);
      const nextIdx = idx < 0 || idx >= KOLAM_ARTWORKS.length - 1 ? 0 : idx + 1;
      return KOLAM_ARTWORKS[nextIdx].id;
    });
  }, []);

  if (adminOpen) {
    return (
      <MotionConfig reducedMotion="user">
        <AdminPortal onExit={closeAdminPortal} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="page-shell page-shell--routed">
        <Navbar
          currentRoute={route}
          onNavigate={navigate}
          onAddKolam={openAdminPortal}
        />

        <main className="page-main">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: PAGE_EASE }}
            >
              {route === '/' && (
                <HeroSection
                  onSelectArtwork={handleSelectArtwork}
                  onNavigate={navigate}
                />
              )}

              {route === '/explore' && (
                <MargazhiTimeline isStandalonePage onNavigate={navigate} />
              )}

              {route === '/dedication' && (
                <DedicationSection isStandalonePage onNavigate={navigate} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <Footer onNavigate={navigate} />

        <LightboxModal
          artwork={selectedArtwork}
          currentIndex={selectedIndex >= 0 ? selectedIndex : 0}
          totalCount={KOLAM_ARTWORKS.length}
          onClose={handleCloseLightbox}
          onPrev={handlePrevArtwork}
          onNext={handleNextArtwork}
        />
      </div>
    </MotionConfig>
  );
};

export default App;
