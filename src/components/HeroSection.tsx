import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Maximize2 } from 'lucide-react';
import type { PublicRoute } from '../lib/router';
import { KOLAM_ARTWORKS, KolamArtwork } from '../data/kolams';
import { ArtworkImage } from './ArtworkImage';
import { KolamDiamondMark, KolamMandalaLinework } from './KolamMotif';

interface HeroSectionProps {
  onSelectArtwork: (artwork: KolamArtwork) => void;
  onNavigate: (route: PublicRoute) => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const HeroSection: React.FC<HeroSectionProps> = ({
  onSelectArtwork,
  onNavigate,
}) => {
  const heroPlates = useMemo(
    () => KOLAM_ARTWORKS.filter((item) => item.featuredInHero),
    []
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const activeArtwork = heroPlates[activeIndex] ?? KOLAM_ARTWORKS[0];

  return (
    <section id="home" className="hero-section">
      {/* Subtle heritage mandala linework in the ivory background */}
      <div className="hero-ornament hero-ornament--left" aria-hidden="true">
        <KolamMandalaLinework size={520} />
      </div>
      <div className="hero-ornament hero-ornament--right" aria-hidden="true">
        <KolamMandalaLinework size={360} />
      </div>

      <div className="container-wide hero-grid">
        {/* Editorial Typographic Column */}
        <div className="hero-copy">
          <motion.div
            className="hero-kicker"
            initial={{ opacity: 0.9, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            <KolamDiamondMark size={14} className="hero-kicker-icon" />
            <span className="ui-label">A Personal Digital Art Museum</span>
          </motion.div>

          <motion.h1
            className="hero-tamil-title tamil-text"
            initial={{ opacity: 0.92, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.04, ease: EASE }}
          >
            ராஜியின்
            <br />
            கைவண்ணம்
          </motion.h1>

          <motion.p
            className="hero-english-name"
            initial={{ opacity: 0.9, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
          >
            Rajiyin Kaivannam
          </motion.p>

          <motion.div
            className="hero-rule"
            initial={{ scaleX: 0.4, opacity: 0.8 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.12, ease: EASE }}
            aria-hidden="true"
          />

          <motion.p
            className="hero-tagline"
            initial={{ opacity: 0.9, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
          >
            &ldquo;Every kolam has a story. Every colour carries her touch.&rdquo;
          </motion.p>

          <motion.p
            className="hero-supporting"
            initial={{ opacity: 0.88, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: EASE }}
          >
            A mother&rsquo;s art, preserved through generations.
          </motion.p>

          <motion.div
            className="hero-actions"
            initial={{ opacity: 0.9, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24, ease: EASE }}
          >
            <a
              href="/explore"
              className="btn-primary"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/explore');
              }}
            >
              <span>Explore Rajiyin Kaivannam</span>
              <ArrowRight size={15} strokeWidth={2} />
            </a>
            <a
              href="/dedication"
              className="btn-secondary"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/dedication');
              }}
            >
              A Dedication to Amma
            </a>
          </motion.div>
        </div>

        {/* Museum Pedestal Showcase Featuring Real Original Kolam Photographs */}
        <motion.div
          className="hero-showcase"
          initial={{ opacity: 0.92, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.08, ease: EASE }}
        >
          <div className="hero-frame-outer">
            <div className="hero-frame-mat">
              <button
                type="button"
                className="hero-artwork-trigger"
                onClick={() => onSelectArtwork(activeArtwork)}
                aria-label={`Open ${activeArtwork.title} in full view`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeArtwork.id}
                    className={`hero-artwork-stage hero-artwork-stage--${activeArtwork.orientation}`}
                    initial={{ opacity: 0, scale: 0.99 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.995 }}
                    transition={{ duration: 0.4, ease: EASE }}
                  >
                    <ArtworkImage
                      src={activeArtwork.image}
                      alt={activeArtwork.alt}
                      fit="contain"
                      priority
                      className="hero-artwork-img"
                    />
                  </motion.div>
                </AnimatePresence>

                <span className="hero-zoom-hint" aria-hidden="true">
                  <Maximize2 size={14} strokeWidth={1.8} />
                  <span>View Plate</span>
                </span>
              </button>

              <div className="hero-plaque">
                <div className="hero-plaque-meta">
                  <span className="ui-label hero-plate-num">
                    {activeArtwork.plate} · Editorial Label
                  </span>
                  <h2 className="hero-plaque-title">{activeArtwork.title}</h2>
                  <p className="hero-plaque-tamil tamil-text">{activeArtwork.tamilTitle}</p>
                </div>

                <div className="hero-plate-switcher" role="tablist" aria-label="Select featured kolam plate">
                  {heroPlates.map((plate, index) => {
                    const isActive = index === activeIndex;
                    return (
                      <button
                        key={plate.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Show ${plate.title}`}
                        className={`hero-thumb-btn ${isActive ? 'is-active' : ''}`}
                        onClick={() => setActiveIndex(index)}
                      >
                        <img src={plate.image} alt="" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
