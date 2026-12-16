import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, RotateCw } from 'lucide-react';

/** Shows a website inside the dashboard. The site's own page handles every sign-in. */
export default function SiteFrame({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const [full, setFull] = useState<boolean>(false);
  const [tick, setTick] = useState<number>(0);
  const [slow, setSlow] = useState<boolean>(false);
  const loaded = useRef<boolean>(false);

  useEffect(() => {
    loaded.current = false; setSlow(false);
    const t = window.setTimeout(() => { if (!loaded.current) setSlow(true); }, 8000);
    return () => window.clearTimeout(t);
  }, [url, tick]);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [full]);

  let host = '';
  try { host = new URL(url).host; } catch { /* ignore */ }
  const popup = () => { window.open(url, 'yaks-bank', 'popup=yes,width=520,height=820,noopener,noreferrer'); };

  return (
    <div className={'pf-frame' + (full ? ' is-full' : '')}>
      <div className="pf-frame-bar">
        <strong>{title}</strong><small>{host}</small>
        <span className="yk-grow" />
        <button type="button" className="yk-iconbtn" onClick={() => setTick((n) => n + 1)} aria-label="Reload"><RotateCw size={17} aria-hidden="true" /></button>
        <button type="button" className="yk-iconbtn" onClick={popup} aria-label="Open in a separate window"><ExternalLink size={17} aria-hidden="true" /></button>
        <button type="button" className="yk-iconbtn" onClick={() => setFull(!full)} aria-label={full ? 'Exit full screen' : 'Full screen'}>
          {full ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}
        </button>
        <button type="button" className="yk-ghost" onClick={onClose}>Close</button>
      </div>
      <iframe key={url + tick} title={title} src={url} className="pf-iframe"
        sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer" onLoad={() => { loaded.current = true; setSlow(false); }} />
      {slow && (
        <p className="pf-frame-note" role="status">
          Banks usually refuse to appear inside other sites, to protect you. If the page stays blank, use the window button above to open it in its own window.
        </p>
      )}
    </div>
  );
}
// yk-eof
