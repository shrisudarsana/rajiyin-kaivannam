import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { KolamArtwork } from '../data/kolams';
import { ArtworkImage } from './ArtworkImage';
import { KolamDiamondMark } from './KolamMotif';

interface LightboxModalProps {
  artwork: KolamArtwork | null;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const LightboxModal: React.FC<LightboxModalProps> = ({
  artwork,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
}) => {
  useEffect(() => {
    if (!artwork) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [artwork, onClose, onPrev, onNext]);

  return (
    <AnimatePresence>
      {artwork && (
        <motion.div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lightbox-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
          onClick={onClose}
        >
          <button
            type="button"
            className="lightbox-close"
            onClick={onClose}
            aria-label="Close artwork view"
          >
            <X size={22} strokeWidth={1.6} />
          </button>

          <button
            type="button"
            className="lightbox-nav lightbox-nav--prev"
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            aria-label="Previous artwork"
          >
            <ChevronLeft size={26} strokeWidth={1.5} />
          </button>

          <button
            type="button"
            className="lightbox-nav lightbox-nav--next"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            aria-label="Next artwork"
          >
            <ChevronRight size={26} strokeWidth={1.5} />
          </button>

          <motion.div
            key={artwork.id}
            className="lightbox-panel"
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.985, y: 8 }}
            transition={{ duration: 0.3, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lightbox-stage">
              <ArtworkImage
                src={artwork.image}
                alt={artwork.alt}
                fit="contain"
                priority
                className="lightbox-media"
              />
            </div>

            <aside className="lightbox-info">
              <div className="lightbox-meta-top">
                <span className="lightbox-plate ui-label">
                  <KolamDiamondMark size={12} />
                  <span>
                    {artwork.plate} · {currentIndex + 1} / {totalCount}
                  </span>
                </span>
                <span className="lightbox-collection">{artwork.collectionLabel}</span>
              </div>

              <h3 id="lightbox-title" className="lightbox-title">
                {artwork.title}
              </h3>
              <p className="lightbox-tamil tamil-text">{artwork.tamilTitle}</p>
              <p className="lightbox-status-note">{artwork.metadataStatus}</p>

              <div className="lightbox-rule" aria-hidden="true" />

              <p className="lightbox-description">{artwork.observation}</p>

              <dl className="lightbox-details">
                <div className="lightbox-detail-row">
                  <dt className="ui-label">Margazhi Year / Season</dt>
                  <dd className="lightbox-unrecorded">{artwork.recordedYear}</dd>
                </div>

                <div className="lightbox-detail-row">
                  <dt className="ui-label">Observed Colours</dt>
                  <dd className="lightbox-palette-list">
                    {artwork.palette.map((swatch) => (
                      <span key={swatch.hex} className="palette-chip palette-chip--lightbox">
                        <span
                          className="palette-dot palette-dot--lg"
                          style={{ backgroundColor: swatch.hex }}
                          aria-hidden="true"
                        />
                        <span className="palette-chip-text">
                          <span className="palette-chip-name">{swatch.name}</span>
                          <span className="palette-chip-hex">{swatch.hex}</span>
                        </span>
                      </span>
                    ))}
                  </dd>
                </div>
              </dl>

              {/* Inline navigation bar for laptop/tablet/mobile where side arrows would crowd */}
              <div className="lightbox-inline-nav">
                <button
                  type="button"
                  className="lightbox-inline-btn"
                  onClick={onPrev}
                  aria-label="View previous artwork"
                >
                  <ChevronLeft size={16} strokeWidth={1.7} />
                  <span>Previous</span>
                </button>
                <span className="ui-label lightbox-inline-count">
                  {currentIndex + 1} / {totalCount}
                </span>
                <button
                  type="button"
                  className="lightbox-inline-btn"
                  onClick={onNext}
                  aria-label="View next artwork"
                >
                  <span>Next</span>
                  <ChevronRight size={16} strokeWidth={1.7} />
                </button>
              </div>

              <p className="lightbox-hint ui-label">
                Use ← / → arrow keys to browse · Esc to close
              </p>
            </aside>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
