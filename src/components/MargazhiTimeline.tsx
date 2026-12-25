import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Archive, Calendar, ChevronRight, Heart, X } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import type { PublicRoute } from '../lib/router';
import { listPublishedArtworks } from '../services/artworkService';
import { listPublishedCollections } from '../services/collectionService';
import type { ArtworkRow, CollectionRow } from '../types/database';
import { KolamDiamondMark, KolamMandalaLinework } from './KolamMotif';

interface MargazhiTimelineProps {
  onNavigate?: (route: PublicRoute) => void;
  isStandalonePage?: boolean;
}

interface DynamicCollectionGroup {
  collection: CollectionRow;
  artworks: ArtworkRow[];
  coverUrl: string | null;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const MargazhiTimeline: React.FC<MargazhiTimelineProps> = ({
  onNavigate,
  isStandalonePage = false,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [groups, setGroups] = useState<DynamicCollectionGroup[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [activeGroup, setActiveGroup] = useState<DynamicCollectionGroup | null>(null);
  const [selectedArtwork, setSelectedArtwork] = useState<ArtworkRow | null>(null);

  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured) {
      setGroups([]);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const [publishedCollections, publishedArtworks] = await Promise.all([
          listPublishedCollections(),
          listPublishedArtworks(),
        ]);

        if (!mounted) return;

        // Show ONLY actual published collections that contain at least one published artwork.
        const nextGroups: DynamicCollectionGroup[] = publishedCollections
          .map((collection) => {
            const items = publishedArtworks.filter(
              (artwork) => artwork.collection_id === collection.id && Boolean(artwork.image_url)
            );
            return {
              collection,
              artworks: items,
              coverUrl: collection.cover_image || items[0]?.image_url || null,
            };
          })
          .filter((group) => group.artworks.length > 0);

        setGroups(nextGroups);
      } catch {
        // On network/config failure, show the clean empty state rather than invented content.
        if (mounted) setGroups([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!activeGroup && !selectedArtwork) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedArtwork) {
          setSelectedArtwork(null);
        } else {
          setActiveGroup(null);
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [activeGroup, selectedArtwork]);

  const scrollTrack = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(320, el.clientWidth * 0.65);
    el.scrollBy({ left: direction === 'next' ? distance : -distance, behavior: 'smooth' });
  };

  return (
    <section
      id="margazhi"
      className={`margazhi-section ${isStandalonePage ? 'margazhi-section--page' : ''}`}
    >
      <div className="margazhi-watermark" aria-hidden="true">
        <KolamMandalaLinework size={480} />
      </div>

      <div className="container-wide margazhi-inner">
        <div className="margazhi-header-row">
          <div className="section-header margazhi-header">
            <div className="section-kicker section-kicker--light">
              <span className="section-kicker-line" />
              <span className="ui-label">Curated Archive</span>
            </div>
            <p className="section-tamil-sub section-tamil-sub--light tamil-text">
              மார்கழித் தொகுப்புகள்
            </p>
            {isStandalonePage ? (
              <h1 className="section-title section-title--light">Margazhi Collections</h1>
            ) : (
              <h2 className="section-title section-title--light">Margazhi Collections</h2>
            )}
          </div>

          {groups.length > 1 && (
            <div className="timeline-controls" aria-label="Scroll collections">
              <button
                type="button"
                className="timeline-arrow-btn"
                onClick={() => scrollTrack('prev')}
                aria-label="Scroll collections left"
              >
                <ArrowLeft size={18} strokeWidth={1.6} />
              </button>
              <button
                type="button"
                className="timeline-arrow-btn"
                onClick={() => scrollTrack('next')}
                aria-label="Scroll collections right"
              >
                <ArrowRight size={18} strokeWidth={1.6} />
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="margazhi-empty-state" role="status">
            <KolamDiamondMark size={18} className="margazhi-empty-mark" />
            <p className="margazhi-empty-text">Loading published collections…</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="margazhi-empty-state">
            <KolamDiamondMark size={18} className="margazhi-empty-mark" />
            <p className="margazhi-empty-text">
              Collections will appear here as they are created.
            </p>
          </div>
        ) : (
          <div className="timeline-scroll-wrapper" ref={trackRef}>
            <div className="timeline-track margazhi-dynamic-track">
              {groups.map((group, idx) => (
                <motion.article
                  key={group.collection.id}
                  className="margazhi-collection-card"
                  initial={{ opacity: 0.92, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.45, delay: idx * 0.05, ease: EASE }}
                >
                  <button
                    type="button"
                    className="margazhi-collection-btn"
                    onClick={() => {
                      setSelectedArtwork(null);
                      setActiveGroup(group);
                    }}
                    aria-label={`Open ${group.collection.name} collection`}
                  >
                    {group.coverUrl && (
                      <div className="margazhi-collection-media">
                        <img
                          src={group.coverUrl}
                          alt={group.collection.name}
                          loading="lazy"
                        />
                      </div>
                    )}

                    <div className="margazhi-collection-body">
                      <span className="margazhi-collection-count ui-label">
                        <Archive size={12} strokeWidth={1.7} aria-hidden="true" />
                        <span>
                          {group.artworks.length}{' '}
                          {group.artworks.length === 1 ? 'Kolam' : 'Kolams'}
                        </span>
                      </span>

                      <h3 className="margazhi-collection-title">{group.collection.name}</h3>

                      {group.collection.tamil_name && (
                        <p className="margazhi-collection-tamil tamil-text">
                          {group.collection.tamil_name}
                        </p>
                      )}

                      {group.collection.description && (
                        <p className="margazhi-collection-desc">
                          {group.collection.description}
                        </p>
                      )}

                      <span className="margazhi-collection-cta ui-label">
                        <span>View Collection</span>
                        <ChevronRight size={14} strokeWidth={1.8} />
                      </span>
                    </div>
                  </button>
                </motion.article>
              ))}
            </div>
          </div>
        )}

        {isStandalonePage && onNavigate && (
          <div className="explore-stage-footer">
            <div className="explore-dedication-invite">
              <div className="explore-invite-copy">
                <span className="ui-label explore-invite-kicker">
                  <Heart size={12} strokeWidth={1.8} aria-hidden="true" />
                  <span>Final Gallery Room</span>
                </span>
                <p className="explore-invite-tamil tamil-text">அர்ப்பணிப்பு</p>
                <p className="explore-invite-note">
                  Continue through the museum to read the dedication written for Raji.
                </p>
              </div>
              <div className="explore-stage-actions">
                <a
                  href="/"
                  className="explore-home-link"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/');
                  }}
                >
                  <ArrowLeft size={14} strokeWidth={1.8} />
                  <span>Return to Home</span>
                </a>
                <a
                  href="/dedication"
                  className="explore-dedication-cta"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/dedication');
                  }}
                >
                  <span>A Dedication to Amma</span>
                  <ArrowRight size={15} strokeWidth={2} />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Collection Detail Viewer (real published artworks only) */}
      <AnimatePresence>
        {activeGroup && (
          <motion.div
            className="lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dynamic-collection-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            onClick={() => {
              setSelectedArtwork(null);
              setActiveGroup(null);
            }}
          >
            <button
              type="button"
              className="lightbox-close"
              onClick={() => {
                setSelectedArtwork(null);
                setActiveGroup(null);
              }}
              aria-label="Close collection view"
            >
              <X size={22} strokeWidth={1.6} />
            </button>

            <motion.div
              className="collection-viewer-panel"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.3, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="collection-viewer-header">
                <div>
                  <span className="ui-label collection-viewer-kicker">
                    {activeGroup.artworks.length}{' '}
                    {activeGroup.artworks.length === 1
                      ? 'Published Kolam'
                      : 'Published Kolams'}
                  </span>
                  <h3 id="dynamic-collection-title" className="collection-viewer-title">
                    {activeGroup.collection.name}
                  </h3>
                  {activeGroup.collection.tamil_name && (
                    <p className="collection-viewer-tamil tamil-text">
                      {activeGroup.collection.tamil_name}
                    </p>
                  )}
                  {activeGroup.collection.description && (
                    <p className="collection-viewer-desc">
                      {activeGroup.collection.description}
                    </p>
                  )}
                </div>
              </div>

              {selectedArtwork ? (
                <div className="collection-artwork-detail">
                  <button
                    type="button"
                    className="collection-back-btn ui-label"
                    onClick={() => setSelectedArtwork(null)}
                  >
                    <ArrowLeft size={14} />
                    <span>Back to {activeGroup.collection.name}</span>
                  </button>

                  <div className="collection-detail-grid">
                    <div className="collection-detail-stage">
                      {selectedArtwork.image_url && (
                        <img
                          src={selectedArtwork.image_url}
                          alt={selectedArtwork.title}
                        />
                      )}
                    </div>
                    <div className="collection-detail-info">
                      <h4 className="lightbox-title">{selectedArtwork.title}</h4>
                      {selectedArtwork.tamil_title && (
                        <p className="lightbox-tamil tamil-text">
                          {selectedArtwork.tamil_title}
                        </p>
                      )}
                      <div className="lightbox-rule" aria-hidden="true" />
                      {selectedArtwork.description && (
                        <p className="lightbox-description">{selectedArtwork.description}</p>
                      )}
                      <dl className="lightbox-details">
                        {selectedArtwork.creation_date && (
                          <div className="lightbox-detail-row">
                            <dt className="ui-label">Recorded Date</dt>
                            <dd>{selectedArtwork.creation_date}</dd>
                          </div>
                        )}
                        {Array.isArray(selectedArtwork.motifs) &&
                          selectedArtwork.motifs.length > 0 && (
                            <div className="lightbox-detail-row">
                              <dt className="ui-label">Motifs</dt>
                              <dd>{selectedArtwork.motifs.join(', ')}</dd>
                            </div>
                          )}
                        {Array.isArray(selectedArtwork.dominant_colours) &&
                          selectedArtwork.dominant_colours.length > 0 && (
                            <div className="lightbox-detail-row">
                              <dt className="ui-label">Observed Colours</dt>
                              <dd className="lightbox-palette-list">
                                {selectedArtwork.dominant_colours.map((swatch, idx) => (
                                  <span
                                    key={`${swatch.hex}-${idx}`}
                                    className="palette-chip palette-chip--lightbox"
                                  >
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
                          )}
                      </dl>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="collection-viewer-grid">
                  {activeGroup.artworks.map((artwork) => (
                    <button
                      key={artwork.id}
                      type="button"
                      className="collection-viewer-card"
                      onClick={() => setSelectedArtwork(artwork)}
                    >
                      <div className="collection-viewer-thumb">
                        {artwork.image_url && (
                          <img src={artwork.image_url} alt={artwork.title} loading="lazy" />
                        )}
                      </div>
                      <div className="collection-viewer-meta">
                        <h4 className="collection-viewer-art-title">{artwork.title}</h4>
                        {artwork.tamil_title && (
                          <p className="collection-viewer-art-tamil tamil-text">
                            {artwork.tamil_title}
                          </p>
                        )}
                        {artwork.creation_date && (
                          <span className="collection-viewer-date">
                            <Calendar size={12} />
                            <span>{artwork.creation_date}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
