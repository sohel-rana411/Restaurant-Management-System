import { BRAND } from '../config/brand';

// Brand mark: a bowl with rising steam on a warm gradient tile.
export function LogoMark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={`${BRAND.name} logo`} className="logo-mark">
      <defs>
        <linearGradient id="swadghar-mark" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fb923c" />
          <stop offset="1" stopColor="#c2410c" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#swadghar-mark)" />
      <path d="M17 13.5c-2 2.3 2 4.3 0 7M24 11.5c-2 2.3 2 4.3 0 7M31 13.5c-2 2.3 2 4.3 0 7" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
      <path d="M11 25h26a13 13 0 0 1-26 0z" fill="#fff" />
      <rect x="9" y="23.5" width="30" height="3.5" rx="1.75" fill="#fff" opacity="0.85" />
    </svg>
  );
}

// Logo mark plus a two-tone wordmark built from BRAND.name.
export default function Logo({ size = 36, showName = true }) {
  const cut = Math.ceil(BRAND.name.length / 2);
  return (
    <span className="logo">
      <LogoMark size={size} />
      {showName && (
        <span className="logo-word">
          {BRAND.name.slice(0, cut)}
          <span className="logo-word-accent">{BRAND.name.slice(cut)}</span>
        </span>
      )}
    </span>
  );
}
