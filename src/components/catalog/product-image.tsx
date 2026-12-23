'use client';

import { useEffect, useId, useRef, useState } from 'react';

export interface ProductImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  muted?: boolean;
}

/**
 * Shared product thumbnail/photo component for /admin/menu, /menu, and /pos.
 * - Fixed container geometry supplied by caller (`className`) prevents layout shift (CLS).
 * - Uses native lazy loading + object-fit: cover for uploaded product photos.
 * - Falls back to an original warm-cafe inline SVG when no image is set or loading fails.
 */
export function ProductImage({
  src,
  alt,
  className = 'w-full aspect-[4/3] rounded-xl',
  loading = 'lazy',
  muted = false,
}: ProductImageProps) {
  const normalizedSrc = src?.trim() || null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const gradientId = useId();

  const showPhoto = Boolean(normalizedSrc && failedSrc !== normalizedSrc);

  useEffect(() => {
    if (!normalizedSrc || !showPhoto) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setFailedSrc(normalizedSrc);
    }
  }, [normalizedSrc, showPhoto]);

  return (
    <span
      className={`relative block overflow-hidden shrink-0 select-none ${className}`}
      style={{ backgroundColor: 'var(--color-surface-subtle)' }}
      data-has-photo={showPhoto ? 'true' : 'false'}
    >
      {showPhoto && normalizedSrc ? (
        <img
          ref={imgRef}
          src={normalizedSrc}
          alt={alt}
          loading={loading}
          decoding="async"
          onError={() => setFailedSrc(normalizedSrc)}
          className={`block h-full w-full object-cover transition-opacity duration-200 ${
            muted ? 'grayscale-[40%] opacity-75' : ''
          }`}
        />
      ) : (
        <DefaultCafeIllustration gradientId={gradientId} muted={muted} />
      )}
    </span>
  );
}

function DefaultCafeIllustration({
  gradientId,
  muted,
}: {
  gradientId: string;
  muted: boolean;
}) {
  return (
    <svg
      viewBox="0 0 160 120"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      data-fallback="true"
      className={`block h-full w-full ${muted ? 'opacity-70' : ''}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FAF6F0" />
          <stop offset="55%" stopColor="#F2EAE0" />
          <stop offset="100%" stopColor="#E9DCCD" />
        </linearGradient>
      </defs>

      {/* Warm cream backdrop */}
      <rect width="160" height="120" fill={`url(#${gradientId})`} />

      {/* Soft geometric roast-ring halo centered in safe zone */}
      <circle cx="80" cy="60" r="40" fill="#FFFDF9" fillOpacity="0.68" />
      <circle
        cx="80"
        cy="60"
        r="34"
        fill="none"
        stroke="#DFCEBC"
        strokeWidth="1.25"
        strokeDasharray="3 4"
      />

      {/* Delicate rising aroma steam */}
      <path
        d="M68 41 C66 36, 70 33, 68 28"
        fill="none"
        stroke="#B4652A"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />
      <path
        d="M78 39 C76 33, 81 30, 79 24"
        fill="none"
        stroke="#B4652A"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeOpacity="0.88"
      />
      <path
        d="M88 41 C86 36, 90 33, 88 28"
        fill="none"
        stroke="#B4652A"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />

      {/* Cup handle */}
      <path
        d="M99 54 H105.5 C110.5 54, 113.5 57.5, 113.5 62 C113.5 66.8, 110 70.5, 105 70.5 H98"
        fill="none"
        stroke="#4A2C20"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Porcelain cup silhouette */}
      <path
        d="M55 49 H101 L98.5 71 C97.5 79.5, 90.5 85.5, 81.8 85.5 H74.2 C65.5 85.5, 58.5 79.5, 57.5 71 Z"
        fill="#FFFDF9"
        stroke="#4A2C20"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Warm caramel crema rim */}
      <ellipse cx="78" cy="49" rx="22" ry="4.2" fill="#C97E42" fillOpacity="0.34" />
      <path
        d="M58.5 53.5 C64 56.5, 92 56.5, 97.5 53.5"
        fill="none"
        stroke="#B4652A"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />

      {/* Minimalist coffee bean emblem on cup */}
      <g transform="translate(78 69) rotate(-18)">
        <ellipse cx="0" cy="0" rx="6.2" ry="4.4" fill="#4A2C20" fillOpacity="0.14" />
        <ellipse
          cx="0"
          cy="0"
          rx="5.4"
          ry="3.7"
          fill="none"
          stroke="#644E42"
          strokeWidth="1.4"
        />
        <path
          d="M-3.5 0.6 C-1 -0.8, 1 0.8, 3.5 -0.6"
          fill="none"
          stroke="#644E42"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>

      {/* Saucer line */}
      <path
        d="M49 90.5 C60 94, 96 94, 107 90.5"
        fill="none"
        stroke="#4A2C20"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
