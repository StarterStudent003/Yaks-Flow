import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Menu, ShieldAlert, X } from 'lucide-react';
import { LEGAL_KINDS, LEGAL_TITLE } from './legal';
import { DEFAULT_LOOK, legalFor, useManaged } from './manage';
import type { Managed } from './manage';
import CookieBanner from './CookieBanner';
import { SocialRow, safeUrl } from './icons';
import PageExtras from './PageExtras';
import { FaWhatsapp } from 'react-icons/fa6';
import type { SiteConfig } from './data';
import './site.css';

export const NAV: [string, string][] = [['/', 'Home'], ['/traders', 'Traders'], ['/markets', 'Markets'], ['/learn', 'Learn'], ['/tools', 'Tools'], ['/news', 'Live TV'], ['/updates', 'Updates'], ['/contact', 'Contact']];

/** Fades things in as they scroll into view. Without motion preference or observer support everything is simply shown. */
export function useReveal(): void {
  useEffect(() => {
    document.querySelectorAll('.st main .st-sh, .st main .st-tc, .st main .st-pillars li, .st main .st-post, .st-fgrid > div').forEach((e) => e.classList.add('st-rv'));
    const els = Array.from(document.querySelectorAll<HTMLElement>('.st-rv'));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window);
    if (still) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((es) => { es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  });
}

/** The risk warning: a capsule at the bottom that opens the full text in a sheet. */
function RiskWarning({ brand, email, m }: { brand: string; email: string; m: Managed }) {
  const [open, setOpen] = useState(false);
  const close = useRef<HTMLButtonElement | null>(null);
  const pill = useRef<HTMLButtonElement | null>(null);
  const d = legalFor(m, 'risk', brand, email);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    close.current?.focus();
    const back = pill.current;
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev; back?.focus({ preventScroll: true }); };
  }, [open]);
  return (
    <>
      <button ref={pill} type="button" className="st-risk" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="st-risk-i"><ShieldAlert size={18} aria-hidden="true" /></span>Risk warning
      </button>
      {open && (
        <div className="st-rsk-bg" onClick={() => setOpen(false)}>
          <div className="st-rsk" role="dialog" aria-modal="true" aria-labelledby="st-rsk-t" onClick={(e) => e.stopPropagation()}>
            <div className="st-rsk-h">
              <span className="st-risk-i big"><ShieldAlert size={26} aria-hidden="true" /></span>
              <h2 id="st-rsk-t">{d.title}</h2>
              <button ref={close} type="button" className="st-rsk-x" aria-label="Close risk warning" onClick={() => setOpen(false)}><X size={20} aria-hidden="true" /></button>
            </div>
            <div className="st-rsk-b">
              <p className="st-rsk-intro">{d.intro}</p>
              {d.sections.map((s) => <section key={s.h}><h3>{s.h}</h3>{s.p.map((t) => <p key={t}>{t}</p>)}</section>)}
            </div>
            <button type="button" className="st-btn is-solid" onClick={() => setOpen(false)}>I understand the risk</button>
          </div>
        </div>
      )}
    </>
  );
}

export default function SiteLayout({ cfg, children }: { cfg: SiteConfig; children: ReactNode }) {
  const loc = useLocation();
  const [open, setOpen] = useState(false);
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
    window.scrollTo({ top: 0 });
  }, [loc.hash, loc.pathname]);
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
    if (document.getElementById('st-font')) return;
    const l = document.createElement('link');
    l.id = 'st-font'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=Playfair+Display:wght@500;600&family=Manrope:wght@400;600;700;800&display=swap';
    document.head.appendChild(l);
  }, []);
  useReveal();
  const m = useManaged();
  const nav = NAV.filter(([p]) => m.sections.pages[p.slice(1)] !== false);
  if (m.sections.pages[loc.pathname.slice(1)] === false) return <Navigate to="/" replace />;
  const lk = m.look;
  const a = lk.accent;
  const style = (lk.font !== DEFAULT_LOOK.font ? '.st{--serif:"' + lk.font + '",Georgia,serif}' : '')
    + (a.toLowerCase() !== DEFAULT_LOOK.accent.toLowerCase() ? '.st{--gold:' + a + ';--gold-hi:color-mix(in srgb,' + a + ' 60%,#fff);--gold-lo:color-mix(in srgb,' + a + ' 70%,#000);--goldg:linear-gradient(135deg,color-mix(in srgb,' + a + ' 55%,#fff),' + a + ' 45%,color-mix(in srgb,' + a + ' 75%,#000))}' : '')
    + (lk.scale !== 1 ? '.st main,.st .st-foot{zoom:' + lk.scale + '}' : '')
    + (lk.motion ? '' : '.st *,.st *::before,.st *::after{animation:none!important;transition:none!important}.st .st-rv,.st .st-in,.st .st-line1>span{opacity:1!important;transform:none!important}.st .st-track{animation:none}')
    + lk.css;

  const on = (p: string): boolean => loc.pathname === p;
  return (
    <div className="st" id="top-root">
      {style && <style>{style}</style>}
      <header className="st-head">
        <nav className="st-nav" aria-label="Main">
          <Link to="/" className="st-brand" aria-label={cfg.brand + ' home'}><img className="st-mark" src="/favicon-192.png" alt="" width={34} height={34} /><b>{cfg.brand}</b></Link>
          <ul className="st-links">
            {nav.map(([p, label]) => <li key={p}><Link to={p} className={on(p) ? 'is-on' : ''} aria-current={on(p) ? 'page' : undefined}>{label}</Link></li>)}
          </ul>
          <Link to="/login" className="st-cta">Client login</Link>
          <button type="button" className="st-burger" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
        </nav>
      </header>
      <div className={'st-sheet' + (open ? ' is-open' : '')} aria-hidden={!open}>
        <ul>
          {nav.map(([p, label], i) => <li key={p} style={{ transitionDelay: open ? i * 45 + 'ms' : '0ms' }}><Link to={p} tabIndex={open ? 0 : -1}>{label}</Link></li>)}
          <li style={{ transitionDelay: open ? nav.length * 45 + 'ms' : '0ms' }}><Link to="/login" className="st-sheet-cta" tabIndex={open ? 0 : -1}>Client login</Link></li>
        </ul>
      </div>

      <div className="st-bgfx" aria-hidden="true"><i /><i /><i /></div>
      <main id="main">{children}<PageExtras path={loc.pathname} cfg={cfg} sections={m.sections} /></main>

      <footer className="st-foot st-foot2">
        <div className="st-wrap">
          <div className="st-fcta st-rv"><h2>{m.sections.cta}</h2>{m.sections.pages.contact !== false && <Link to="/contact" className="st-btn is-solid">Contact the team</Link>}</div>
          <div className="st-fmid">
            <div className="st-fbrand"><h2>{cfg.brand}</h2><p>{m.sections.footLine}</p><SocialRow links={cfg.socials} size={20} all /></div>
            <div className="st-fcols">
              <div><h3>Explore</h3><ul>{nav.map(([p, label]) => <li key={p}><Link to={p}>{label}</Link></li>)}</ul></div>
              <div><h3>Legal</h3><ul>{LEGAL_KINDS.map((k) => <li key={k}><Link to={'/legal/' + k}>{LEGAL_TITLE[k]}</Link></li>)}</ul><h3>Clients</h3><ul><li><Link to="/login">Client login</Link></li><li><Link to="/forgot-password">Forgot password</Link></li></ul></div>
            </div>
          </div>
          <div className="st-fine2">
            <p><ShieldAlert size={15} aria-hidden="true" /> <b>Risk warning:</b> trading forex, CFDs and crypto is high risk and you can lose all your money. Content here is education, not advice. <Link to="/legal/risk">Read the full warning</Link>.</p>
            <p>© {new Date().getFullYear()} {cfg.brand}. All rights reserved.</p>
            <p className="st-pow">Powered by <a href="https://yalerima.com.ng" target="_blank" rel="noopener noreferrer">Yalerima Technologies Limited</a> <span>yalerima.com.ng</span></p>
          </div>
        </div>
      </footer>
      {m.sections.parts.whatsapp !== false && <a className="st-wa" href={safeUrl(cfg.socials.whatsapp) || 'https://www.whatsapp.com/'} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp"><FaWhatsapp size={24} aria-hidden="true" /></a>}

      <RiskWarning brand={cfg.brand} email={cfg.email} m={m} />
      {m.ready && m.cookies.on && <CookieBanner key={m.cookies.version} c={m.cookies} />}
      <button type="button" className={'st-top' + (far ? ' is-on' : '')} aria-label="Back to top" tabIndex={far ? 0 : -1} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Top</button>
    </div>
  );
}
// yk-eof
