import type { CSSProperties } from 'react';
import GoldMark from './GoldMark';
import './loader.css';

const COLS = 5, ROWS = 4;
/** The gold symbol is cut into frames. They fly apart and fit back together while the site opens. */
const SHARDS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const c = i % COLS, r = Math.floor(i / COLS);
  const a = ((i * 137) % 360) * (Math.PI / 180), d = 70 + ((i * 53) % 60);
  return {
    key: i,
    style: {
      clipPath: `inset(${(r * 100) / ROWS}% ${100 - ((c + 1) * 100) / COLS}% ${100 - ((r + 1) * 100) / ROWS}% ${(c * 100) / COLS}%)`,
      '--dx': Math.round(Math.cos(a) * d) + 'px',
      '--dy': Math.round(Math.sin(a) * d) + 'px',
      '--rt': (((i * 41) % 90) - 45) + 'deg',
      '--dl': ((c + r) * 0.09).toFixed(2) + 's',
    } as CSSProperties,
  };
});

/** Full-screen loading screen for the public website. */
export default function SiteLoader() {
  return (
    <div className="sl" role="status" aria-live="polite" aria-label="Loading">
      <div className="sl-stage" aria-hidden="true">
        {SHARDS.map((s) => <span key={s.key} className="sl-sh" style={s.style}><GoldMark size={190} /></span>)}
      </div>
      <b className="sl-t">XAU/USD</b>
      <span className="sl-s">Loading</span>
    </div>
  );
}
// yk-eof
