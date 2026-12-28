import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, Menu, ShieldAlert, X } from 'lucide-react';
import { LEGAL_KINDS, LEGAL_TITLE } from './legal';
import { SocialRow } from './icons';
import type { SiteConfig } from './data';
import './site.css';

export const NAV: [string, string][] = [['top', 'Home'], ['traders', 'Traders'], ['markets', 'Markets'], ['/learn', 'Learn'], ['/tools', 'Tools'], ['news', 'Live news'], ['updates', 'Updates'], ['contact', 'Contact']];

/** Fades things in as they scroll into view. Without motion preference or observer support everything is simply shown. */
export function useReveal(): void {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.st-rv'));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window);
    if (still) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((es) => { es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  });
}

export default function SiteLayout({ cfg, children, home, updates = false }: { cfg: SiteConfig; children: ReactNode; home: boolean; updates?: boolean }) {
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('top');
  const [far, setFar] = useState(false);
  const raf = useRef(0);

  useEffect(() => {
    document.body.classList.add('yk-site');
    document.documentElement.classList.add('yk-site-h');
    return () => { document.body.classList.remove('yk-site'); document.documentElement.classList.remove('yk-site-h'); };
  }, []);
  useEffect(() => { setOpen(false); }, [loc.pathname, loc.hash]);
  useEffect(() => {
    if (loc.hash) { const t = window.setTimeout(() => { document.getElementById(loc.hash.slice(1))?.scrollIntoView({ block: 'start' }); }, 60); return () => window.clearTimeout(t); }
    if (!home) window.scrollTo({ top: 0 });
  }, [loc.hash, loc.pathname, home]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);
  useEffect(() => {
    const on = (): void => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => setFar(window.scrollY > 700)); };
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf.current); };
  }, []);
  useEffect(() => {
    if (!home || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => { es.forEach((x) => { if (x.isIntersecting) setActive(x.target.id); }); }, { rootMargin: '-45% 0px -50% 0px' });
    NAV.forEach(([id]) => { const e = document.getElementById(id); if (e) io.observe(e); });
    return () => io.disconnect();
  }, [home]);
  useReveal();

  const to = (id: string): string => (id === 'top' ? '/' : id.startsWith('/') ? id : '/#' + id);
  const items = NAV.filter(([id]) => id !== 'updates' || updates);
  const on = (id: string): boolean => (id.startsWith('/') ? loc.pathname === id : home && active === id);
  return (
    <div className="st" id="top-root">
      <header className="st-head">
        <nav className="st-nav" aria-label="Main">
          <Link to="/" className="st-brand" aria-label={cfg.brand + ' home'}><span className="st-mono" aria-hidden="true">FX</span><b>{cfg.brand}</b></Link>
          <ul className="st-links">
            {items.map(([id, label]) => <li key={id}><Link to={to(id)} className={on(id) ? 'is-on' : ''} aria-current={on(id) ? 'page' : undefined}>{label}</Link></li>)}
          </ul>
          <Link to="/login" className="st-cta">Client login <ArrowUpRight size={16} aria-hidden="true" /></Link>
          <button type="button" className="st-burger" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
        </nav>
      </header>
      <div className={'st-sheet' + (open ? ' is-open' : '')} aria-hidden={!open}>
        <ul>
          {items.map(([id, label], i) => <li key={id} style={{ transitionDelay: open ? i * 45 + 'ms' : '0ms' }}><Link to={to(id)} tabIndex={open ? 0 : -1}>{label}</Link></li>)}
          <li style={{ transitionDelay: open ? items.length * 45 + 'ms' : '0ms' }}><Link to="/login" className="st-sheet-cta" tabIndex={open ? 0 : -1}>Client login <ArrowUpRight size={22} aria-hidden="true" /></Link></li>
        </ul>
      </div>

      <main id="main">{children}</main>

      <footer className="st-foot">
        <div className="st-wrap st-fgrid">
          <div className="st-fbrand">
            <span className="st-mono big" aria-hidden="true">FX</span>
            <h2>{cfg.brand}</h2>
            <p>{cfg.traders.map((t) => t.name).join(' · ')}</p>
            <SocialRow links={cfg.socials} size={20} />
          </div>
          <div><h3>Explore</h3><ul>{items.map(([id, label]) => <li key={id}><Link to={to(id)}>{label}</Link></li>)}</ul></div>
          <div><h3>Legal</h3><ul>{LEGAL_KINDS.map((k) => <li key={k}><Link to={'/legal/' + k}>{LEGAL_TITLE[k]}</Link></li>)}</ul></div>
          <div><h3>Clients</h3><ul><li><Link to="/login">Client login</Link></li><li><Link to="/#contact">Ask for access</Link></li><li><Link to="/learn">Learn the markets</Link></li><li><Link to="/forgot-password">Forgot password</Link></li></ul></div>
        </div>
        <div className="st-wrap st-fine2">
          <p><ShieldAlert size={15} aria-hidden="true" /> <b>Risk warning:</b> trading forex, CFDs and crypto is high risk and you can lose all your money. Content here is education, not advice. <Link to="/legal/risk">Read the full warning</Link>.</p>
          <p>© {new Date().getFullYear()} {cfg.brand}. All rights reserved.</p>
          <p className="st-pow">Powered by <a href="https://yalerima.com.ng" target="_blank" rel="noopener noreferrer">Yalerima Technologies Limited</a> <span>yalerima.com.ng</span></p>
        </div>
      </footer>

      <button type="button" className={'st-top' + (far ? ' is-on' : '')} aria-label="Back to top" tabIndex={far ? 0 : -1} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowUp size={20} aria-hidden="true" /></button>
    </div>
  );
}
// yk-eof
