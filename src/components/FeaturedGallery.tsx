import React from 'react';
import { motion } from 'framer-motion';
import { Expand, RotateCcw } from 'lucide-react';
import {
  ART_COLLECTIONS,
  CollectionSlug,
  KOLAM_ARTWORKS,
  KolamArtwork,
} from '../data/kolams';
import { ArtworkImage } from './ArtworkImage';
import { KolamDivider } from './KolamMotif';

interface FeaturedGalleryProps {
  activeFilter: CollectionSlug | 'all';
  onFilterChange: (filter: CollectionSlug | 'all') => void;
  onSelectArtwork: (artwork: KolamArtwork) => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const FeaturedGallery: React.FC<FeaturedGalleryProps> = ({
  activeFilter,
  onFilterChange,
  onSelectArtwork,
}) => {
  const filteredArtworks =
    activeFilter === 'all'
      ? KOLAM_ARTWORKS
      : KOLAM_ARTWORKS.filter((item) => item.collection === activeFilter);

  const isSingleResult = filteredArtworks.length === 1;
  const isPairResult = filteredArtworks.length === 2;
  const activeCollection = ART_COLLECTIONS.find((col) => col.slug === activeFilter);

  return (
    <section id="gallery" className="gallery-section">
      <div className="container-wide">
        <div className="section-header section-header--centered">
          <div className="section-kicker">
            <span className="section-kicker-line" />
            <span className="ui-label">Exhibition Room</span>
            <span className="section-kicker-line" />
          </div>
          <p className="section-tamil-sub tamil-text">சிறப்புப் படைப்புகள்</p>
          <h2 className="section-title">Featured Creations</h2>
          <p className="section-intro">
            Six original photographs presented uncropped and unaltered — honouring every petal,
            line, and hand-scattered grain of colour as captured.
          </p>
          <p className="editorial-disclaimer">
            Titles and notes describe visible motifs; original names and Margazhi dates are not
            yet recorded.
          </p>
        </div>

        {/* Minimal Editorial Collection Filter */}
        <div className="filter-bar" role="tablist" aria-label="Filter gallery by collection">
          <button
            type="button"
            role="tab"
            aria-selected={activeFilter === 'all'}
            className={`filter-pill ${activeFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => onFilterChange('all')}
          >
            All Creations
            <span className="filter-count">{KOLAM_ARTWORKS.length}</span>
          </button>

          {ART_COLLECTIONS.map((col) => {
            const count = KOLAM_ARTWORKS.filter((item) => item.collection === col.slug).length;
            return (
              <button
                key={col.slug}
                type="button"
                role="tab"
                aria-selected={activeFilter === col.slug}
                className={`filter-pill ${activeFilter === col.slug ? 'is-active' : ''}`}
                onClick={() => onFilterChange(col.slug)}
              >
                {col.title}
                <span className="filter-count">{count}</span>
              </button>
            );
          })}
        </div>

        {activeFilter !== 'all' && activeCollection && (
          <div className="filter-status-bar">
            <p className="filter-status-text">
              Showing <strong>{filteredArtworks.length}</strong>{' '}
              {filteredArtworks.length === 1 ? 'creation' : 'creations'} in{' '}
              <span className="filter-status-name">{activeCollection.title}</span>
              <span className="filter-status-tamil tamil-text">
                {activeCollection.tamilTitle}
              </span>
            </p>
            <button
              type="button"
              className="filter-reset-btn"
              onClick={() => onFilterChange('all')}
            >
              <RotateCcw size={13} strokeWidth={1.8} />
              <span>View All Creations</span>
            </button>
          </div>
        )}

        {/* Single-result museum spotlight layout (eliminates awkward empty space) */}
        {isSingleResult ? (
          filteredArtworks.map((artwork) => (
            <motion.article
              key={artwork.id}
              className={`spotlight-card spotlight-card--${artwork.orientation}`}
              initial={{ opacity: 0.9, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <button
                type="button"
                className="spotlight-image-btn"
                onClick={() => onSelectArtwork(artwork)}
                aria-label={`Inspect ${artwork.title} in full view`}
              >
                <div
                  className="spotlight-image-frame"
                  style={{ aspectRatio: `${artwork.width} / ${artwork.height}` }}
                >
                  <ArtworkImage
                    src={artwork.image}
                    alt={artwork.alt}
                    fit="cover"
                    priority
                    className="gallery-card-media"
                  />
                  <span className="gallery-card-overlay" aria-hidden="true">
                    <span className="gallery-expand-badge">
                      <Expand size={15} strokeWidth={1.7} />
                      <span>Open Plate</span>
                    </span>
                  </span>
                </div>
              </button>

              <div className="spotlight-body">
                <div className="gallery-card-meta">
                  <span className="gallery-plate ui-label">{artwork.plate}</span>
                  <span className="gallery-category">{artwork.collectionLabel}</span>
                </div>

                <h3 className="spotlight-title">{artwork.title}</h3>
                <p className="spotlight-tamil tamil-text">{artwork.tamilTitle}</p>
                <p className="spotlight-status-tag">{artwork.metadataStatus}</p>

                <div className="spotlight-rule" aria-hidden="true" />

                <p className="spotlight-observation">{artwork.observation}</p>

                <div className="spotlight-palette-block">
                  <span className="ui-label spotlight-palette-label">Observed Colours</span>
                  <div className="palette-chip-list">
                    {artwork.palette.map((swatch) => (
                      <span key={swatch.hex} className="palette-chip">
                        <span
                          className="palette-dot"
                          style={{ backgroundColor: swatch.hex }}
                          aria-hidden="true"
                        />
                        <span>{swatch.name}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="spotlight-footer">
                  <span className="spotlight-year">
                    Year / Season: <em>{artwork.recordedYear}</em>
                  </span>
                  <button
                    type="button"
                    className="btn-primary spotlight-open-btn"
                    onClick={() => onSelectArtwork(artwork)}
                  >
                    <Expand size={14} strokeWidth={1.8} />
                    <span>Inspect Full Plate</span>
                  </button>
                </div>
              </div>
            </motion.article>
          ))
        ) : (
          /* Balanced exhibition grid for 2-item pairs and full 6-item view */
          <div className={`editorial-grid ${isPairResult ? 'is-pair' : ''}`}>
            {filteredArtworks.map((artwork, idx) => (
              <motion.article
                key={artwork.id}
                className={`gallery-card gallery-card--${artwork.orientation} ${
                  activeFilter === 'all' ? `gallery-slot-${idx + 1}` : ''
                }`}
                initial={{ opacity: 0.92, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.45, delay: (idx % 4) * 0.04, ease: EASE }}
              >
                <button
                  type="button"
                  className="gallery-card-button"
                  onClick={() => onSelectArtwork(artwork)}
                  aria-label={`Inspect ${artwork.title} in full view`}
                >
                  <div
                    className="gallery-card-frame"
                    style={{ aspectRatio: `${artwork.width} / ${artwork.height}` }}
                  >
                    <ArtworkImage
                      src={artwork.image}
                      alt={artwork.alt}
                      fit="cover"
                      priority
                      className="gallery-card-media"
                    />
                    <span className="gallery-card-overlay" aria-hidden="true">
                      <span className="gallery-expand-badge">
                        <Expand size={15} strokeWidth={1.7} />
                        <span>Open Plate</span>
                      </span>
                    </span>
                  </div>

                  <div className="gallery-card-caption">
                    <div className="gallery-card-meta">
                      <span className="gallery-plate ui-label">{artwork.plate}</span>
                      <span className="gallery-category">{artwork.collectionLabel}</span>
                    </div>

                    <h3 className="gallery-card-title">{artwork.title}</h3>
                    <p className="gallery-card-tamil tamil-text">{artwork.tamilTitle}</p>

                    <div className="gallery-card-footer">
                      <div
                        className="palette-swatches"
                        aria-label={`Observed colours: ${artwork.palette
                          .map((p) => p.name)
                          .join(', ')}`}
                      >
                        {artwork.palette.slice(0, 5).map((swatch) => (
                          <span
                            key={swatch.hex}
                            className="palette-dot"
                            style={{ backgroundColor: swatch.hex }}
                            title={swatch.name}
                          />
                        ))}
                      </div>
                      <span className="gallery-meta-note">Descriptive label</span>
                    </div>
                  </div>
                </button>
              </motion.article>
            ))}
          </div>
        )}

        <KolamDivider className="gallery-bottom-divider" />
      </div>
    </section>
  );
};
