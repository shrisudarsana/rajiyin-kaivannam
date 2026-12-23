import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { ART_COLLECTIONS, CollectionSlug, KOLAM_ARTWORKS } from '../data/kolams';
import { ArtworkImage } from './ArtworkImage';

interface ArtCollectionsProps {
  onSelectCollection: (slug: CollectionSlug) => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const ArtCollections: React.FC<ArtCollectionsProps> = ({ onSelectCollection }) => {
  return (
    <section id="collections" className="collections-section">
      <div className="container-wide">
        <div className="section-header section-header--centered">
          <div className="section-kicker">
            <span className="section-kicker-line" />
            <span className="ui-label">Curated Galleries</span>
            <span className="section-kicker-line" />
          </div>
          <p className="section-tamil-sub tamil-text">கலைத் தொகுப்புகள்</p>
          <h2 className="section-title">Art Collections</h2>
          <p className="section-intro">
            Five rooms organised by motif, symmetry, and spirit — inviting visitors to wander
            through Raji&rsquo;s visual vocabulary one form at a time.
          </p>
        </div>

        <div className="collections-grid">
          {ART_COLLECTIONS.map((collection, idx) => {
            const count = KOLAM_ARTWORKS.filter(
              (item) => item.collection === collection.slug
            ).length;

            return (
              <motion.article
                key={collection.slug}
                className={`collection-card collection-slot-${idx + 1}`}
                initial={{ opacity: 0.9, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.5, delay: (idx % 3) * 0.06, ease: EASE }}
              >
                <button
                  type="button"
                  className="collection-card-btn"
                  onClick={() => onSelectCollection(collection.slug)}
                  aria-label={`Explore ${collection.title}`}
                >
                  <div
                    className="collection-image-wrap"
                    style={{ aspectRatio: collection.aspectRatio }}
                  >
                    <ArtworkImage
                      src={collection.coverImage}
                      alt={collection.coverAlt}
                      fit="cover"
                      className="collection-media"
                    />
                  </div>

                  <div className="collection-card-content">
                    <div className="collection-card-top">
                      <span className="collection-tamil tamil-text">{collection.tamilTitle}</span>
                      <span className="collection-count ui-label">
                        {count} {count === 1 ? 'Work' : 'Works'}
                      </span>
                    </div>

                    <div className="collection-title-row">
                      <h3 className="collection-title">{collection.title}</h3>
                      <span className="collection-arrow" aria-hidden="true">
                        <ArrowUpRight size={17} strokeWidth={1.7} />
                      </span>
                    </div>

                    <p className="collection-desc">{collection.description}</p>
                  </div>
                </button>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
