import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, Keyboard, Link2, Search, Share2, Sparkles, Type, WifiOff, X } from 'lucide-react';
import { keep } from './consent';
import { startPrefetch } from './prefetch';
import { AdPopup, AdSlot } from '../ads/AdSlot';
import './features.css';

const SearchDialog = lazy(() => import('./SearchDialog'));
const RKEY = 'yk.site.recent.v1';
const TKEY = 'yk.site.textsize.v1';
const SIZES = [1, 1.12, 1.25];

/** Typical trading hours, 9am to 6pm local time in each financial centre. Daylight saving is handled by the clock itself. */
const CENTRES: [string, string][] = [['Sydney', 'Australia/Sydney'], ['Tokyo', 'Asia/Tokyo'], ['London', 'Europe/London'], ['New York', 'America/New_York']];
function sessions(now: Date): { name: string; open: boolean }[] {
  return CENTRES.map(([name, tz]) => {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', hour12: false }).formatToParts(now);
    const day = f.find((p) => p.type === 'weekday')?.value ?? '';
    const h = Number(f.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    return { name, open: day !== 'Sat' && day !== 'Sun' && h >= 9 && h < 18 };
  });
}
function weekendClosed(now: Date): boolean {
  const d = now.getUTCDay(), h = now.getUTCHours();
  return d === 6 || (d === 5 && h >= 22) || (d === 0 && h < 22);
}

function SessionStrip() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(t); }, []);
  const closed = weekendClosed(now);
  const list = sessions(now);
  const clock = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return (
    <section className="sf-sess" aria-label="Forex market sessions now">
      <div className="st-wrap">
        <p><b>Forex market now</b> <span>Your time {clock}</span> · {closed ? 'Closed for the weekend. It reopens on Sunday evening, UTC.' : 'Open around the clock on weekdays.'}</p>
        <ul>{list.map((s) => <li key={s.name} className={s.open && !closed ? 'is-open' : ''}><i aria-hidden="true" />{s.name}<small>{s.open && !closed ? 'open' : 'closed'}</small></li>)}</ul>
        <small>Sessions are typical hours, 9am to 6pm local time. Brokers may differ.</small>
      </div>
    </section>
  );
}

export default function SiteFeatures() {
  const loc = useLocation();
  const [bar, setBar] = useState(0);
  const [dockOpen, setDockOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [help, setHelp] = useState(false);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const [toast, setToast] = useState('');
  const [size, setSize] = useState<number>(() => { try { const n = Number(localStorage.getItem(TKEY)); return SIZES.includes(n) ? n : 1; } catch { return 1; } });
  const [recent, setRecent] = useState<string[]>(() => { try { const a = JSON.parse(localStorage.getItem(RKEY) ?? '[]') as unknown; return Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string').slice(0, 5) : []; } catch { return []; } });
  const raf = useRef(0);
  const say = useCallback((t: string) => { setToast(t); window.setTimeout(() => setToast(''), 2200); }, []);

  useEffect(() => startPrefetch(), []);
  useEffect(() => {
    const on = (): void => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => { const h = document.documentElement.scrollHeight - window.innerHeight; setBar(h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0); }); };
    on(); window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf.current); };
  }, [loc.pathname]);
  useEffect(() => {
    const up = (): void => setOffline(false), down = (): void => setOffline(true);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  useEffect(() => {
    // pictures below the first screen load only when needed
    document.querySelectorAll<HTMLImageElement>('.st main img, .st footer img').forEach((img, i) => {
      if (i === 0 || img.getAttribute('fetchpriority') === 'high' || img.loading === 'lazy') return;
      img.loading = 'lazy'; img.decoding = 'async';
    });
    setRecent((r) => { const n = [loc.pathname, ...r.filter((x) => x !== loc.pathname)].slice(0, 5); keep(RKEY, JSON.stringify(n)); return n; });
  }, [loc.pathname]);
  useEffect(() => {
    const st = document.createElement('style');
    st.id = 'sf-size'; st.textContent = size === 1 ? '' : `.st main{zoom:${size}}`;
    document.getElementById('sf-size')?.remove(); document.head.appendChild(st);
    keep(TKEY, String(size));
    return () => st.remove();
  }, [size]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); setSearch(true); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') setHelp((v) => !v);
      else if (e.key === 't') window.scrollTo({ top: 0, behavior: 'smooth' });
      else if (e.key === 'Escape') setHelp(false);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const share = async (): Promise<void> => {
    const url = window.location.href, title = document.title;
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url); say('Link copied');
    } catch { /* cancelled */ }
  };
  const copy = async (): Promise<void> => { try { await navigator.clipboard.writeText(window.location.href); say('Link copied'); } catch { say('Could not copy'); } };
  const closeSearch = useCallback(() => setSearch(false), []);

  return (
    <>
      <a href="#main" className="sf-skip">Skip to content</a>
      <div className="sf-bar" aria-hidden="true"><i style={{ width: bar + '%' }} /></div>
      {offline && <div className="sf-off" role="status"><WifiOff size={16} aria-hidden="true" /> You are offline. Some parts may not update until you reconnect.</div>}
      <AdSlot place="website" formats={['hero', 'banner', 'card']} className="sf-ad" />
      <SessionStrip />
      <AdPopup place="website" />
      <div className={'sf-dock' + (dockOpen ? ' is-open' : '')}>
        <div className="sf-acts" role="toolbar" aria-label="Page tools" aria-hidden={!dockOpen}>
          <button type="button" tabIndex={dockOpen ? 0 : -1} aria-label="Search the website" title="Search ( / )" onClick={() => setSearch(true)}><Search size={18} /></button>
          <button type="button" tabIndex={dockOpen ? 0 : -1} aria-label="Share this page" title="Share" onClick={() => void share()}><Share2 size={18} /></button>
          <button type="button" tabIndex={dockOpen ? 0 : -1} aria-label="Copy link" title="Copy link" onClick={() => void copy()}><Link2 size={18} /></button>
          <button type="button" tabIndex={dockOpen ? 0 : -1} aria-label={'Text size ' + Math.round(size * 100) + ' percent. Change size'} title="Text size" onClick={() => setSize((s) => SIZES[(SIZES.indexOf(s) + 1) % SIZES.length])}><Type size={18} /><small>{Math.round(size * 100)}%</small></button>
          <button type="button" tabIndex={dockOpen ? 0 : -1} aria-label="Keyboard shortcuts" title="Shortcuts ( ? )" onClick={() => setHelp(true)}><Keyboard size={18} /></button>
        </div>
        <button type="button" className="sf-tog" aria-expanded={dockOpen} aria-label={dockOpen ? 'Hide page tools' : 'Show page tools'} onClick={() => setDockOpen((v) => !v)}>{dockOpen ? <X size={18} /> : <Sparkles size={18} />}</button>
      </div>
      {toast && <div className="sf-toast" role="status"><Check size={15} aria-hidden="true" /> {toast}</div>}
      {search && <Suspense fallback={null}><SearchDialog onClose={closeSearch} recent={recent.filter((p) => p !== loc.pathname)} /></Suspense>}
      {help && (
        <div className="sq-bg" onClick={() => setHelp(false)}>
          <div className="sq sf-help" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={(e) => e.stopPropagation()}>
            <div className="sq-in"><Keyboard size={18} aria-hidden="true" /><b>Keyboard shortcuts</b><button type="button" aria-label="Close" onClick={() => setHelp(false)}><X size={18} /></button></div>
            <dl><dt>/ or Ctrl+K</dt><dd>Search the website</dd><dt>t</dt><dd>Back to the top</dd><dt>?</dt><dd>Show or hide this list</dd><dt>Esc</dt><dd>Close a window</dd></dl>
          </div>
        </div>
      )}
    </>
  );
}
// yk-eof
