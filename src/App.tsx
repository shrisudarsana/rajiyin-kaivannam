import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { KOLAM_ARTWORKS, KolamArtwork } from './data/kolams';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { MargazhiTimeline } from './components/MargazhiTimeline';
import { DedicationSection } from './components/DedicationSection';
import { Footer } from './components/Footer';
import { LightboxModal } from './components/LightboxModal';
import { AdminPortal } from './components/admin/AdminPortal';

export const App: React.FC = () => {
  const [selectedArtworkId, setSelectedArtworkId] = useState<string | null>(null);
  const [adminOpen, setAdminOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash === '#admin';
  });

  useEffect(() => {
    const handleHashChange = () => {
      setAdminOpen(window.location.hash === '#admin');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const openAdminPortal = useCallback(() => {
    setSelectedArtworkId(null);
    setAdminOpen(true);
    if (typeof window !== 'undefined' && window.location.hash !== '#admin') {
      window.history.pushState(null, '', '#admin');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const closeAdminPortal = useCallback(() => {
    setAdminOpen(false);
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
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
      <div className="page-shell">
        <Navbar onAddKolam={openAdminPortal} />

        <main>
          <HeroSection onSelectArtwork={handleSelectArtwork} />
          <MargazhiTimeline onAddKolam={openAdminPortal} />
          <DedicationSection />
        </main>

        <Footer />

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
