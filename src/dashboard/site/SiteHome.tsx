import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, LockKeyhole } from 'lucide-react';
import { useSiteConfig } from './data';
import type { SiteConfig } from './data';
import { SocialRow } from './icons';
import { Ticker } from './Markets';
import SiteLayout from './SiteLayout';

const PHOTOS = ['/hero/yaks1.png', '/hero/yaks2.png', '/hero/yaks3.png'];

/** The changing photos behind the hero. A photo is only downloaded shortly before it is shown. */
function HeroPhotos() {
  const [i, setI] = useState(0);
  const [seen, setSeen] = useState(1);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const next = window.setTimeout(() => setSeen((n) => Math.max(n, i + 2)), 2500);
    const turn = window.setTimeout(() => { if (!document.hidden) setI((v) => (v + 1) % PHOTOS.length); }, 6000);
    return () => { window.clearTimeout(next); window.clearTimeout(turn); };
  }, [i]);
  return (
    <div className="st-bg" aria-hidden="true">
      {PHOTOS.slice(0, seen).map((src, k) => <img key={src} src={src} alt="" decoding="async" className={k === i ? 'is-on' : ''} />)}
    </div>
  );
}

function Hero({ cfg }: { cfg: SiteConfig }) {
  return (
    <section id="top" className="st-hero st-dark">
      <HeroPhotos />
      <div className="st-wrap st-hgrid">
        <div className="st-htext">
          <p className="st-eyebrow st-in" style={{ animationDelay: '.05s' }}>Forex traders · Education · Community</p>
          <h1 aria-label="Yaks Trading Flow">
            <span className="st-line1"><span style={{ animationDelay: '.15s' }}>Yaks</span></span>
            <span className="st-line1"><span style={{ animationDelay: '.3s' }}>Trading Flow</span></span>
          </h1>
          <p className="st-sub st-in" style={{ animationDelay: '.6s' }}>{cfg.tagline}</p>
          <div className="st-ctas st-in" style={{ animationDelay: '.75s' }}>
            <Link to="/login" className="st-btn is-solid">Client login <LockKeyhole size={17} aria-hidden="true" /></Link>
            <Link to="/traders" className="st-btn">Meet the traders <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <SocialRow links={cfg.socials} size={19} />
        </div>
      </div>
      <Ticker />
    </section>
  );
}

function About({ cfg }: { cfg: SiteConfig }) {
  return (
    <section id="about" className="st-sec st-light">
      <div className="st-wrap st-two">
        <div className="st-rv"><p className="st-eyebrow">About us</p><h2 className="st-h2">Markets are noisy. We keep it simple.</h2></div>
        <div className="st-rv" style={{ transitionDelay: '.1s' }}>
          <p className="st-lead">{cfg.about}</p>
          <ul className="st-pillars">
            <li><b>01</b><span><strong>Education first</strong>We explain why we take a trade, not only what we took.</span></li>
            <li><b>02</b><span><strong>Risk before reward</strong>Every idea starts with how much can be lost and where it is wrong.</span></li>
            <li><b>03</b><span><strong>A real community</strong>Clients get a private dashboard, news alarms, a journal and group chat.</span></li>
          </ul>
        </div>
      </div>
    </section>
  );
}

export default function SiteHome() {
  const cfg = useSiteConfig();
  const { hash } = useLocation();
  useEffect(() => { document.title = cfg.brand + ' · Forex traders'; }, [cfg.brand]);
  const moved = ['traders', 'markets', 'news', 'updates', 'contact'].find((x) => hash === '#' + x);
  if (moved) return <Navigate to={'/' + moved} replace />;
  return (
    <SiteLayout cfg={cfg}>
      <Hero cfg={cfg} />
      <About cfg={cfg} />
      <section id="learn" className="st-sec st-light st-learn">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Learn and plan</p><h2 className="st-h2">Know the risk before you take it.</h2><p className="st-lead">Free lessons, a glossary and the calculators professionals use before every trade.</p></div>
          <div className="st-lgrid">
            {[['The course', 'Eight short lessons from your first currency quote to a written trading plan.', '/learn#course'], ['Position size', 'Find the lot size that risks exactly what you can afford.', '/tools'], ['Market hours', 'See which of Sydney, Tokyo, London and New York is open now.', '/tools'], ['Glossary', 'Spread, margin, leverage and thirty more terms explained plainly.', '/learn#glossary']].map(([t, d, h], i) => (
              <Link key={t} to={h} className="st-lc st-rv" style={{ transitionDelay: i * 0.07 + 's' }}><span>{String(i + 1).padStart(2, '0')}</span><h3>{t}</h3><p>{d}</p><ArrowUpRight size={20} aria-hidden="true" /></Link>
            ))}
          </div>
        </div>
      </section>
      <section className="st-sec st-dark st-access">
        <div className="st-wrap st-rv">
          <LockKeyhole size={34} aria-hidden="true" />
          <h2 className="st-h2">Client area</h2>
          <p className="st-lead">Registered clients get a private dashboard. There is no public sign-up: our administrators create your account and give you your login details. Already have them?</p>
          <div className="st-ctas"><Link to="/login" className="st-btn is-solid">Client login <ArrowUpRight size={17} aria-hidden="true" /></Link><Link to="/contact" className="st-btn">How to get access</Link></div>
        </div>
      </section>
    </SiteLayout>
  );
}
// yk-eof
