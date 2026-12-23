import React, { useState } from 'react';
import { KolamMandalaLinework } from './KolamMotif';

interface ArtworkImageProps {
  src: string;
  alt: string;
  className?: string;
  fit?: 'cover' | 'contain';
  priority?: boolean;
  label?: string;
}

/**
 * Renders original kolam photographs untouched.
 * If an image fails to load, displays a dignified archival placeholder instead of unrelated media.
 */
export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  alt,
  className = '',
  fit = 'cover',
  priority = true,
  label = 'Artwork photograph unavailable',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className={`artwork-placeholder ${className}`} role="img" aria-label={alt}>
        <KolamMandalaLinework size={120} className="artwork-placeholder-motif" />
        <p className="artwork-placeholder-tamil tamil-text">ராஜியின் கைவண்ணம்</p>
        <span className="artwork-placeholder-text ui-label">{label}</span>
      </div>
    );
  }

  return (
    <div className={`artwork-media is-loaded ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setHasError(true)}
        style={{ objectFit: fit }}
      />
    </div>
  );
};
