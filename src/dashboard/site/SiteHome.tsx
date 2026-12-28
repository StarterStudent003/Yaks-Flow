import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowUpRight, LockKeyhole } from 'lucide-react';
import { usePosts, useSiteConfig } from './data';
import type { SiteConfig } from './data';
import { CryptoTable, FxPanel, Ticker } from './Markets';
import LiveNews from './LiveNews';
import LiveForex from './Tv';
import TeamSlider from './TeamSlider';
import SiteLayout from './SiteLayout';

const PHOTOS = ['/hero/yaks1.png', '/hero/yaks2.png', '/hero/yaks3.png'];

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
  const { posts } = usePosts();
  useEffect(() => { document.title = cfg.brand + ' · Forex traders'; }, [cfg.brand]);
  const moved = ['traders', 'markets', 'news', 'updates', 'contact'].find((x) => hash === '#' + x);
  if (moved) return <Navigate to={'/' + moved} replace />;
  return (
    <SiteLayout cfg={cfg}>
      <Hero cfg={cfg} />
      <LiveForex />
      <section className="st-sec st-light">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Live market</p><h2 className="st-h2">Market prices and exchange rates.</h2><p className="st-lead">Crypto prices that move as you watch, daily currency rates and a converter.</p></div>
          <div className="st-mgrid st-rv"><CryptoTable /><FxPanel /></div>
        </div>
      </section>
      <section className="st-sec st-dark">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Our team</p><h2 className="st-h2">We are a team.</h2><p className="st-lead">{cfg.about}</p></div>
          <TeamSlider traders={cfg.traders} />
          <p className="st-mid"><Link to="/traders" className="st-btn">Meet our traders <ArrowUpRight size={17} aria-hidden="true" /></Link></p>
          <ul className="st-pillars">
            <li><b>01</b><span><strong>Education first</strong>We explain why we take a trade, not only what we took.</span></li>
            <li><b>02</b><span><strong>Risk before reward</strong>Every idea starts with how much can be lost and where it is wrong.</span></li>
            <li><b>03</b><span><strong>A real community</strong>Clients get a private dashboard, news alarms, a journal and group chat.</span></li>
          </ul>
        </div>
      </section>
      <section className="st-sec st-light">
        <div className="st-wrap st-two top">
          <div className="st-rv"><p className="st-eyebrow">Live world news</p><h2 className="st-h2">Watch the news as it breaks.</h2><p className="st-lead">Market news moves prices. Pick a channel and watch.</p></div>
          <div className="st-rv"><LiveNews /></div>
        </div>
      </section>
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
      {posts.length > 0 && <section className="st-sec st-dark">
        <div className="st-wrap">
          <div className="st-sh"><p className="st-eyebrow">Updates</p><h2 className="st-h2">Latest from the team.</h2></div>
          <div className="st-posts">{posts.slice(0, 3).map((p) => <article key={p.id} className="st-post"><h3>{p.title}</h3><p>{p.body.slice(0, 160)}</p><Link to="/updates">Read more</Link></article>)}</div>
        </div>
      </section>}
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
