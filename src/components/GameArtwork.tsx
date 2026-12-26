import React from 'react';
import bkashLogoImg from '../assets/images/bkash_brand_icon_1797418032712.jpg';
import nagadLogoImg from '../assets/images/nagad_brand_icon_1797418032044.jpg';
import rocketLogoImg from '../assets/images/rocket_brand_icon_1797418032238.jpg';
import type { PaymentMethodName } from '../types';
import { isValidImageSrc } from '../utils/imageUpload';

export const BrandWordmark: React.FC<{ compact?: boolean; iconOnly?: boolean }> = ({
  compact = false,
  iconOnly = false,
}) => (
  <span className="inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 select-none">
    <svg
      width={compact ? 24 : 30}
      height={compact ? 24 : 30}
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="bt-gem" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4F9DE8" />
          <stop offset="100%" stopColor="#1472D6" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="#E8F3FD" />
      <polygon points="14,11 26,11 32,19 20,31 8,19" fill="url(#bt-gem)" />
      <polygon points="14,11 26,11 20,19" fill="#8CC0F2" opacity="0.65" />
    </svg>
    {!iconOnly && (
      <span
        className={`font-extrabold tracking-tight text-[#0B4A93] leading-none ${
          compact ? 'text-[15px] sm:text-xl' : 'text-lg sm:text-xl'
        }`}
      >
        BLUE<span className="text-[#1E88E5]">TOPUP</span>
      </span>
    )}
  </span>
);

export const GameTileArt: React.FC<{
  shortCode: string;
  from: string;
  to: string;
  imageUrl?: string;
  size?: 'sm' | 'md';
}> = ({ shortCode, from, to, imageUrl, size = 'md' }) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const gradId = `game-grad-${shortCode}-${size}`;

  React.useEffect(() => {
    setImgFailed(false);
    const el = imgRef.current;
    setLoaded(Boolean(el && el.complete && el.naturalWidth > 0));
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#E8F2FC]">
        {!loaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#EAF3FD] via-[#F4F9FF] to-[#E1EEFC] animate-pulse"
          />
        )}
        <img
          ref={imgRef}
          src={imageUrl}
          alt={shortCode}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover block transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 160 160"
      className="w-full h-full block"
      role="img"
      aria-label={`${shortCode} emblem`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width="160" height="160" fill={`url(#${gradId})`} />
      <circle cx="132" cy="28" r="34" fill="#FFFFFF" opacity="0.09" />
      <circle cx="24" cy="136" r="42" fill="#FFFFFF" opacity="0.07" />
      <polygon
        points="80,26 98,42 80,58 62,42"
        fill="#FFFFFF"
        opacity="0.22"
      />
      <text
        x="80"
        y="102"
        fontSize="50"
        fontWeight="800"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="Plus Jakarta Sans, sans-serif"
        letterSpacing="-1"
      >
        {shortCode}
      </text>
    </svg>
  );
};

export const PaymentMethodMark: React.FC<{
  method: PaymentMethodName;
  accentColor?: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ method, accentColor, logoUrl, size = 'md' }) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [logoUrl, method]);

  const sizeClasses =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : 'w-11 h-11 rounded-xl';

  const lower = method.toLowerCase();
  const customValid = logoUrl && isValidImageSrc(logoUrl) ? logoUrl.trim() : '';

  const builtInPhoto =
    lower.includes('bkash') || lower.includes('বিকাশ')
      ? bkashLogoImg
      : lower.includes('nagad') || lower.includes('নগদ')
      ? nagadLogoImg
      : lower.includes('rocket') || lower.includes('রকেট')
      ? rocketLogoImg
      : '';

  const activePhoto = customValid || builtInPhoto;

  if (activePhoto && !imgFailed) {
    return (
      <div
        className={`${sizeClasses} shrink-0 overflow-hidden bg-white border border-[#D9E8F7] shadow-xs flex items-center justify-center`}
      >
        <img
          src={activePhoto}
          alt={`${method} logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover block"
        />
      </div>
    );
  }

  if (lower.includes('bkash') || lower.includes('বিকাশ')) {
    return (
      <svg viewBox="0 0 48 48" className={`${sizeClasses} shrink-0`} aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#FCE7F1" />
        <path d="M15 14l10 7-3 13-11-9z" fill="#E2136E" />
        <path d="M25 21l10-4-4 12-9 5z" fill="#B80D58" />
      </svg>
    );
  }
  if (lower.includes('nagad') || lower.includes('নগদ')) {
    return (
      <svg viewBox="0 0 48 48" className={`${sizeClasses} shrink-0`} aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#FFF1E2" />
        <circle cx="24" cy="24" r="11" fill="#F7941D" />
        <path d="M19 29c2-7 6-11 11-11-3 4-5 8-6 12z" fill="#FFFFFF" />
      </svg>
    );
  }
  if (lower.includes('rocket') || lower.includes('রকেট')) {
    return (
      <svg viewBox="0 0 48 48" className={`${sizeClasses} shrink-0`} aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#F4EAF7" />
        <path d="M24 12c5 4 7 10 6 16l-6 8-6-8c-1-6 1-12 6-16z" fill="#8C3494" />
        <circle cx="24" cy="22" r="3.5" fill="#FFFFFF" />
      </svg>
    );
  }

  const fill = accentColor || '#1472D6';
  const code = method.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'PM';
  return (
    <svg viewBox="0 0 48 48" className={`${sizeClasses} shrink-0`} aria-hidden="true">
      <rect width="48" height="48" rx="14" fill={fill} opacity="0.14" />
      <rect x="6" y="6" width="36" height="36" rx="11" fill={fill} />
      <text
        x="24"
        y="29"
        fontSize="14"
        fontWeight="800"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {code}
      </text>
    </svg>
  );
};

export const AndroidAppIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#0F8A4D"
      d="M17.52 7.56l1.34-2.32a.5.5 0 00-.86-.5l-1.36 2.36A8.17 8.17 0 0012 5.75c-1.7 0-3.28.51-4.64 1.35L6 4.74a.5.5 0 00-.86.5l1.34 2.32A7.54 7.54 0 004 13.25V14h16v-.75a7.54 7.54 0 00-2.48-5.69zM9 11.25a1 1 0 110-2 1 1 0 010 2zm6 0a1 1 0 110-2 1 1 0 010 2z"
    />
    <path
      fill="#0F8A4D"
      d="M5 15.25V18a2 2 0 002 2h1v2a1 1 0 102 0v-2h4v2a1 1 0 102 0v-2h1a2 2 0 002-2v-2.75H5z"
    />
  </svg>
);

export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#25D366"
      d="M12 2C6.48 2 2 6.48 2 12c0 1.99.52 3.84 1.42 5.45L2 22l4.87-1.37C8.16 21.48 10 22 12 22c5.52 0 10-4.48 10-10S17.52 2 12 2z"
    />
    <path
      fill="#FFF"
      d="M17.6 14.1c-.3-.15-1.78-.87-2.05-.97-.27-.1-.47-.15-.67.15-.2.3-.77.98-.95 1.18-.18.2-.36.22-.66.07-.3-.15-1.26-.47-2.38-1.45-1.05-.93-1.48-1.83-1.66-2.09-.18-.26-.02-.4.12-.53.13-.12.3-.32.45-.48.15-.17.2-.3.3-.5.09-.2.04-.36-.02-.5-.06-.14-.66-1.6-.9-2.21-.24-.62-.48-.54-.67-.55l-.57-.01c-.18 0-.48.07-.73.35s-1.02 1.02-1.02 2.49c0 1.47 1.05 2.88 1.2 3.09.15.2 2.09 3.17 5.06 4.48.69.31 1.28.49 1.7.63.71.23 1.36.19 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.42-.08-.13-.27-.2-.56-.34z"
    />
  </svg>
);

export const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
    <circle cx="120" cy="120" r="120" fill="#229ED9" />
    <path d="M98 175c-3.8 0-3.2-1.4-4.5-5l-11-36 89-53" fill="#c8daea" />
    <path d="M98 175c3 0 4.3-1.4 6-3l16-15-20-12" fill="#a9c9dd" />
    <path
      d="M100 145l48 35c5.5 3 9.5 1.5 11-5l20-93c2-8-3-11-8-9l-117 45c-8 3-8 7-1.5 9l30 9 69-44c3.3-2 6.3-1 3 1.5l-56 53z"
      fill="#fff"
    />
  </svg>
);
