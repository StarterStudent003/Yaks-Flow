import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Megaphone, X } from 'lucide-react';
import { dismissed, loadAds, pick, safeHref, track } from './ads';
import type { Ad, Format, Place } from './ads';
import './ads.css';

/** One advertisement, drawn in its format. `preview` turns off counting and links. */
export function AdView({ ad, onClose, preview = false }: { ad: Ad; onClose?: () => void; preview?: boolean }) {
  const ref = useRef<HTMLElement | null>(null);
  const href = safeHref(ad.cta_url);
  const counted = useRef(false);
  useEffect(() => {
    if (preview || counted.current || !ref.current) return;
    const el = ref.current;
    if (typeof IntersectionObserver === 'undefined') { counted.current = true; track(ad.id, 'view'); return; }
    const io = new IntersectionObserver((es) => { if (es[0]?.isIntersecting && !counted.current) { counted.current = true; track(ad.id, 'view'); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [ad.id, preview]);
  const go = (): void => { if (!preview) track(ad.id, 'click'); };
  const external = /^https:/i.test(href);
  const cta = href
    ? <a className="ad-cta" href={preview ? undefined : href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer sponsored' : undefined} onClick={(e) => { if (preview) e.preventDefault(); go(); }}>{ad.cta_label || 'Learn more'}<ArrowUpRight size={16} aria-hidden="true" /></a>
    : null;
  return (
    <aside ref={ref} className={'ad ad-' + ad.format} aria-label={'Advertisement: ' + ad.title}>
      <div className="ad-in">
        {ad.image && <div className="ad-img"><img src={ad.image} alt="" loading="lazy" decoding="async" /></div>}
        <div className="ad-tx">
          <p className="ad-tag"><Megaphone size={13} aria-hidden="true" /> Ad{ad.sponsor ? ' · ' + ad.sponsor : ''}</p>
          <h3>{ad.title}</h3>
          {ad.body && <p className="ad-b">{ad.body}</p>}
        </div>
        {cta}
        {onClose && <button type="button" className="ad-x" aria-label="Close this ad" onClick={onClose}><X size={16} aria-hidden="true" /></button>}
      </div>
    </aside>
  );
}

/** Shows one live ad of the given format(s) for a place. Shows nothing when there is none. */
export function AdSlot({ place, formats, closable = false, className = '' }: { place: Place; formats: Format[]; closable?: boolean; className?: string }) {
  const [ad, setAd] = useState<Ad | null>(null);
  const key = formats.join(',');
  useEffect(() => {
    let on = true;
    void loadAds(place).then((l) => { if (on) setAd(pick(l.filter((a) => formats.includes(a.format)), l.filter((a) => dismissed.has(a.id)).map((a) => a.id))); });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, key]);
  if (!ad) return null;
  return <div className={'ad-slot ' + className}><AdView ad={ad} onClose={closable ? () => { dismissed.add(ad.id); setAd(null); } : undefined} /></div>;
}

/** A window that opens once per visit, a few seconds after the page opens. */
export function AdPopup({ place, delay = 6000 }: { place: Place; delay?: number }) {
  const [ad, setAd] = useState<Ad | null>(null);
  useEffect(() => {
    let on = true, t = 0;
    void loadAds(place).then((l) => {
      const a = pick(l.filter((x) => x.format === 'popup'), l.filter((x) => dismissed.has(x.id)).map((x) => x.id));
      if (a && on) t = window.setTimeout(() => { if (on) setAd(a); }, delay);
    });
    return () => { on = false; window.clearTimeout(t); };
  }, [place, delay]);
  useEffect(() => {
    if (!ad) return;
    const k = (e: KeyboardEvent): void => { if (e.key === 'Escape') { dismissed.add(ad.id); setAd(null); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ad]);
  if (!ad) return null;
  const close = (): void => { dismissed.add(ad.id); setAd(null); };
  return <div className="ad-pop" role="dialog" aria-modal="true" aria-label="Advertisement" onClick={close}><div onClick={(e) => e.stopPropagation()}><AdView ad={ad} onClose={close} /></div></div>;
}
// yk-eof
