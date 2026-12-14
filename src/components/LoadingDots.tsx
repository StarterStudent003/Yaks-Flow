import React from 'react';
import '../styles/loader.css';

interface LoadingDotsProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}
const PX = { sm: 36, md: 52, lg: 84 };
const N = 4;

export const LoadingDots: React.FC<LoadingDotsProps> = ({ label = 'AUTHENTICATING', size = 'md' }) => {
  const tiles = Array.from({ length: N * N }, (_, i) => {
    const c = i % N;
    const r = Math.floor(i / N);
    const style = {
      backgroundPosition: `${(c * 100) / (N - 1)}% ${(r * 100) / (N - 1)}%`,
      '--x': `${(((i * 37) % 9) - 4) * 12}px`,
      '--y': `${(((i * 53) % 9) - 4) * 12}px`,
      '--r': `${(((i * 29) % 7) - 3) * 35}deg`,
      '--d': `${(c + r) * 0.07}s`
    } as React.CSSProperties;
    return { i, style };
  });
  return (
    <div className={`yaks-loader-wrapper loader-${size}`} role="status" aria-live="polite">
      <div className="yk-tiles" style={{ '--s': `${PX[size]}px` } as React.CSSProperties}>
        {tiles.map((t) => <span key={t.i} className="yk-tile" style={t.style} />)}
      </div>
      {label && <span className="yaks-loader-label">{label}</span>}
    </div>
  );
};

export default LoadingDots;
