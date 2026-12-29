import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useSiteConfig } from './data';
import type { SiteConfig } from './data';
import { Ticker } from './Markets';
import LiveBoard from './LiveBoard';
import HomeExtras, { TodayStrip } from './HomeExtras';
import TeamSlider from './TeamSlider';
import SiteLayout from './SiteLayout';
import { lines, pairs, useManaged } from './manage';
import type { Sections } from './manage';

const PHOTOS = ['/hero/yaks1.webp', '/hero/yaks2.webp', '/hero/yaks3.webp'];

/** The changing photos behind the hero. A photo is only downloaded shortly before it is shown. */
function HeroPhotos({ i, setI, photos, secs }: { i: number; setI: (f: (v: number) => number) => void; photos: string[]; secs: number }) {
  const [was, setWas] = useState(-1);
  const [seen, setSeen] = useState(1);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const next = window.setTimeout(() => setSeen((n) => Math.max(n, i + 2)), 2500);
    const turn = window.setTimeout(() => { if (!document.hidden) { setWas(i); setI((v) => (v + 1) % photos.length); } }, secs * 1000);
    return () => { window.clearTimeout(next); window.clearTimeout(turn); };
  }, [i, setI, photos.length, secs]);
  return (
    <div className="st-bg" aria-hidden="true">
      {photos.slice(0, seen).map((src, k) => <img key={k} src={src} alt="" decoding="async" fetchPriority={k === 0 ? 'high' : 'low'} className={k === i ? 'is-on' : k === was ? 'is-was' : ''} />)}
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

function Hero({ cfg, s }: { cfg: SiteConfig; s: Sections }) {
  const [i, setI] = useState(0);
  const photos = PHOTOS.map((p, k) => s.photos[k] || p);
  return (
    <section id="top" className="st-hero st-dark">
      <div className="st-stage">
        <HeroPhotos i={i} setI={setI} photos={photos} secs={s.heroSecs} />
        <div className="st-name">
          <h1 aria-label={cfg.brand}><span className="st-n1">Yaks</span><span className="st-n2">Trading Flow</span></h1>
          <p className="st-team">{s.teamLine}</p>
          <p key={i} className="st-why">{s.why[i]}</p>
        </div>
      </div>
      <Ticker />
    </section>
  );
}

export default function SiteHome() {
  const cfg = useSiteConfig();
  const { sections: s } = useManaged();
  const show = (k: string): boolean => s.parts[k] !== false;
  const explore = EXPLORE.filter(([, , h]) => s.pages[h.slice(1)] !== false);
  const { hash } = useLocation();
  useEffect(() => { document.title = cfg.brand + ' · Forex traders'; }, [cfg.brand]);
  const moved = ['traders', 'markets', 'news', 'updates', 'contact'].find((x) => hash === '#' + x);
  if (moved) return <Navigate to={'/' + moved} replace />;
  return (
    <SiteLayout cfg={cfg}>
      <Hero cfg={cfg} s={s} />
      {show('today') && <TodayStrip />}
      {show('live') && <LiveBoard />}
      {show('team') && <section className="st-sec st-dark">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Our team</p><h2 className="st-h2">We are a team.</h2><p className="st-lead">{cfg.about}</p></div>
          <TeamSlider traders={cfg.traders} />
          <p className="st-mid"><Link to="/traders" className="st-btn">Meet our traders</Link></p>
        </div>
      </section>}
      <HomeExtras traders={cfg.traders.length} brand={cfg.brand} parts={s.parts} tips={lines(s.tips)} faq={pairs(s.faq)} />
      {show('explore') && <section className="st-sec st-light">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Explore</p><h2 className="st-h2">Each topic has its own page.</h2></div>
          <div className="st-lgrid">
            {explore.map(([t, d, h], i) => <Link key={h} to={h} className="st-lc st-rv"><span>{String(i + 1).padStart(2, '0')}</span><h3>{t}</h3><p>{d}</p></Link>)}
          </div>
        </div>
      </section>}
    </SiteLayout>
  );
}
// yk-eof
