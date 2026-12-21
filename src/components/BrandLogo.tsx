import React, { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'lg',
  showWordmark = true,
  className = ''
}) => {
  const [imageError, setImageError] = useState(false);

  // Substantially enlarged dimensions for maximum visibility & prestige
  const dimensions = {
    sm: { icon: 52, title: '1.25rem', sub: '0.68rem', gap: '0.85rem' },
    md: { icon: 76, title: '1.65rem', sub: '0.78rem', gap: '1.1rem' },
    lg: { icon: 96, title: '2.1rem', sub: '0.88rem', gap: '1.25rem' }
  }[size];

  return (
    <div
      className={`brand-logo-container ${className}`}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.9rem',
        userSelect: 'none',
        perspective: '1000px'
      }}
      aria-label="Yaks Trading Flow"
    >
      {/* 3D Curved Metallic Shield Frame */}
      <div
        className="brand-logo-3d-frame"
        style={{
          width: dimensions.icon,
          height: dimensions.icon,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '26px',
          background: 'radial-gradient(circle at 35% 30%, #2A2B36 0%, #17171D 70%, #101116 100%)',
          border: '2px solid rgba(191, 195, 204, 0.45)',
          boxShadow: `
            0 16px 36px rgba(0, 0, 0, 0.85),
            0 0 24px rgba(200, 25, 46, 0.35),
            0 0 35px rgba(117, 68, 168, 0.22),
            inset 0 2px 3px rgba(255, 255, 255, 0.45),
            inset 0 -3px 8px rgba(0, 0, 0, 0.8)
          `,
          transform: 'translateZ(20px)',
          padding: '10px'
        }}
      >
        {!imageError ? (
          <img
            src="/yaks-web.webp"
            alt="Yaks Trading Flow"
            onError={() => setImageError(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              filter: 'drop-shadow(0 6px 14px rgba(200, 25, 46, 0.55)) drop-shadow(0 2px 6px rgba(0,0,0,0.8))'
            }}
          />
        ) : (
          /* Precision Geometric Vector Emblem Fallback */
          <svg
            width="82%"
            height="82%"
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="vectorCrimson" x1="10%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor="#E01D35" />
                <stop offset="50%" stopColor="#C8192E" />
                <stop offset="100%" stopColor="#7E0C1C" />
              </linearGradient>
              <linearGradient id="vectorSilver" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="45%" stopColor="#BFC3CC" />
                <stop offset="100%" stopColor="#767A85" />
              </linearGradient>
            </defs>
            <polygon points="50,4 92,24 92,64 50,96 8,64 8,24" fill="#17171D" stroke="url(#vectorSilver)" strokeWidth="3" />
            <polygon points="50,14 82,30 82,58 50,84 18,58 18,30" fill="#101116" stroke="#7544A8" strokeWidth="1.5" />
            <path d="M 28 32 L 48 48 L 48 76 L 36 68 L 36 44 Z" fill="url(#vectorCrimson)" />
            <path d="M 72 32 L 52 48 L 52 76 L 64 68 L 64 44 Z" fill="url(#vectorCrimson)" />
            <polygon points="50,28 58,40 50,52 42,40" fill="url(#vectorSilver)" />
          </svg>
        )}
      </div>

      {/* Typography: Times / Serif Institutional Title for YAKS TRADING FLOW */}
      {showWordmark && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <div
            style={{
              fontFamily: '"Times New Roman", Times, "Playfair Display", Georgia, serif',
              fontSize: `min(${dimensions.title}, 6.7vw)`, whiteSpace: "nowrap",
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: 'var(--color-white)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.55rem',
              textShadow: '0 3px 14px rgba(0, 0, 0, 0.85), 0 0 20px rgba(200, 25, 46, 0.35)',
              textTransform: 'uppercase'
            }}
          >
            <span>YAKS</span>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-crimson)',
                boxShadow: '0 0 12px var(--color-crimson), 0 0 4px #FFFFFF'
              }}
            />
            <span>TRADING</span>
          </div>
          <span
            style={{
              fontFamily: 'var(--font-sans)',
              fontSize: `min(${dimensions.sub}, 3.4vw)`, whiteSpace: "nowrap",
              fontWeight: 700,
              letterSpacing: '0.38em',
              color: 'var(--color-silver)',
              textTransform: 'uppercase',
              marginTop: '4px',
              textShadow: '0 2px 8px rgba(0, 0, 0, 0.8)'
            }}
          >
            FLOW TERMINAL
          </span>
        </div>
      )}
    </div>
  );
};

export default BrandLogo;
