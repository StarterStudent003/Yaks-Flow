import GoldMark from './GoldMark';
import './loader.css';

/** Full-screen loading screen for the public website: a gold progress ring around three gold bars. */
export default function SiteLoader() {
  return (
    <div className="sl" role="status" aria-live="polite" aria-label="Loading">
      <div className="sl-ring">
        <svg viewBox="0 0 120 120" width="150" height="150" aria-hidden="true">
          <defs><linearGradient id="slG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FBE9A6" /><stop offset="1" stopColor="#B88512" /></linearGradient></defs>
          <circle className="sl-bg" cx="60" cy="60" r="54" />
          <circle className="sl-fg" cx="60" cy="60" r="54" />
        </svg>
        <GoldMark size={74} className="sl-mark" />
      </div>
      <b className="sl-t">XAU/USD</b>
      <span className="sl-s">Loading</span>
    </div>
  );
}
// yk-eof
