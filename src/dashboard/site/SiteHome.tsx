import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useSiteConfig } from './data';
import type { SiteConfig } from './data';
import { Ticker } from './Markets';
import LiveBoard from './LiveBoard';
import HomeExtras, { TodayStrip } from './HomeExtras';
import TeamSlider from './TeamSlider';
import SiteLayout from './SiteLayout';

const PHOTOS = ['/hero/yaks1.webp', '/hero/yaks2.webp', '/hero/yaks3.webp'];

/** The purpose written on each photo, in the same order as PHOTOS. */
const PURPOSE = ['Learning the market the right way.', 'Trading with discipline and managed risk.', 'Growing together as one team.'];

/** The changing photos behind the hero. A photo is only downloaded shortly before it is shown. */
function HeroPhotos({ i, setI }: { i: number; setI: (f: (v: number) => number) => void }) {
  const [was, setWas] = useState(-1);
  const [seen, setSeen] = useState(1);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const next = window.setTimeout(() => setSeen((n) => Math.max(n, i + 2)), 2500);
    const turn = window.setTimeout(() => { if (!document.hidden) { setWas(i); setI((v) => (v + 1) % PHOTOS.length); } }, 6000);
    return () => { window.clearTimeout(next); window.clearTimeout(turn); };
  }, [i, setI]);
  return (
    <div className="st-bg" aria-hidden="true">
      {PHOTOS.slice(0, seen).map((src, k) => <img key={src} src={src} alt="" decoding="async" className={k === i ? 'is-on' : k === was ? 'is-was' : ''} />)}
    </div>
  );
}

const EXPLORE: [string, string, string][] = [
  ['Markets', 'Live prices, exchange rates and a currency converter.', '/markets'],
  ['Learn', 'Short lessons, a glossary and common questions.', '/learn'],
  ['Tools', 'Position size, risk calculators and market hours.', '/tools'],
  ['Live TV', 'Watch world market news as it happens.', '/news'],
  ['Updates', 'The latest posts from the team.', '/updates'],
  ['Contact', 'Reach us and get access to the client area.', '/contact'],
];

function Hero({ cfg }: { cfg: SiteConfig }) {
  const [i, setI] = useState(0);
  return (
    <section id="top" className="st-hero st-dark">
      <div className="st-stage">
        <HeroPhotos i={i} setI={setI} />
        <div className="st-name">
          <h1 aria-label={cfg.brand}><span className="st-n1">Yaks</span><span className="st-n2">Trading Flow</span></h1>
          <p className="st-team">We are a team</p>
          <p key={i} className="st-why">{PURPOSE[i]}</p>
        </div>
      </div>
      <Ticker />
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
      <TodayStrip />
      <LiveBoard />
      <section className="st-sec st-dark">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Our team</p><h2 className="st-h2">We are a team.</h2><p className="st-lead">{cfg.about}</p></div>
          <TeamSlider traders={cfg.traders} />
          <p className="st-mid"><Link to="/traders" className="st-btn">Meet our traders</Link></p>
        </div>
      </section>
      <HomeExtras traders={cfg.traders.length} brand={cfg.brand} />
      <section className="st-sec st-light">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Explore</p><h2 className="st-h2">Each topic has its own page.</h2></div>
          <div className="st-lgrid">
            {EXPLORE.map(([t, d, h], i) => <Link key={h} to={h} className="st-lc st-rv"><span>{String(i + 1).padStart(2, '0')}</span><h3>{t}</h3><p>{d}</p></Link>)}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
// yk-eof
