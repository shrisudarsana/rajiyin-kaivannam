import React from 'react';

interface MotifProps {
  className?: string;
  size?: number;
}

/**
 * Minimal traditional pulli-diamond mark used sparingly for brand accents and dividers.
 */
export const KolamDiamondMark: React.FC<MotifProps> = ({ className, size = 18 }) => (
  <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z"
      stroke="currentColor"
      strokeWidth="1.2"
    />
    <path
      d="M12 6.8L17.2 12L12 17.2L6.8 12L12 6.8Z"
      stroke="currentColor"
      strokeWidth="0.9"
      opacity="0.7"
    />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    <circle cx="12" cy="2.5" r="1.1" fill="currentColor" />
    <circle cx="21.5" cy="12" r="1.1" fill="currentColor" />
    <circle cx="12" cy="21.5" r="1.1" fill="currentColor" />
    <circle cx="2.5" cy="12" r="1.1" fill="currentColor" />
  </svg>
);

/**
 * Delicate concentric eight-petal linework watermark evoking hand-drawn floor geometry.
 */
export const KolamMandalaLinework: React.FC<MotifProps> = ({ className, size = 560 }) => {
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  const outerAngles = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 400 400"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="200" cy="200" r="184" stroke="currentColor" strokeWidth="0.7" strokeDasharray="3 6" />
      <circle cx="200" cy="200" r="162" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="200" cy="200" r="118" stroke="currentColor" strokeWidth="0.7" opacity="0.8" />
      <circle cx="200" cy="200" r="64" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="200" cy="200" r="26" stroke="currentColor" strokeWidth="0.8" />

      {angles.map((angle) => (
        <g key={`inner-${angle}`} transform={`rotate(${angle} 200 200)`}>
          <path
            d="M200 136C216 112 222 86 200 54C178 86 184 112 200 136Z"
            stroke="currentColor"
            strokeWidth="0.85"
          />
          <circle cx="200" cy="40" r="2.6" fill="currentColor" opacity="0.7" />
        </g>
      ))}

      {outerAngles.map((angle) => (
        <g key={`outer-${angle}`} transform={`rotate(${angle} 200 200)`}>
          <path
            d="M200 134C212 120 214 106 200 84C186 106 188 120 200 134Z"
            stroke="currentColor"
            strokeWidth="0.7"
            opacity="0.75"
          />
          <circle cx="200" cy="17" r="2" stroke="currentColor" strokeWidth="0.7" />
        </g>
      ))}

      <rect
        x="152"
        y="152"
        width="96"
        height="96"
        stroke="currentColor"
        strokeWidth="0.7"
        opacity="0.55"
      />
      <rect
        x="152"
        y="152"
        width="96"
        height="96"
        transform="rotate(45 200 200)"
        stroke="currentColor"
        strokeWidth="0.7"
        opacity="0.55"
      />
    </svg>
  );
};

/**
 * Refined horizontal museum divider with a centered pulli diamond.
 */
export const KolamDivider: React.FC<{ className?: string; tone?: 'dark' | 'light' }> = ({
  className = '',
  tone = 'dark',
}) => (
  <div className={`kolam-divider kolam-divider--${tone} ${className}`} aria-hidden="true">
    <span className="kolam-divider-line" />
    <KolamDiamondMark size={16} className="kolam-divider-mark" />
    <span className="kolam-divider-line" />
  </div>
);
