import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Calculator, GraduationCap, LineChart, Newspaper, Users } from 'lucide-react';
import { useSiteConfig } from './data';
import { SocialRow } from './icons';
import { Ticker } from './Markets';
import SiteLayout from './SiteLayout';

const PHOTOS = ['/hero/slide-1.webp', '/hero/slide-2.webp', '/hero/slide-3.webp'];

function Gallery({ brand, extra }: { brand: string; extra: string }) {
  const list = extra ? [...PHOTOS, extra] : PHOTOS;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setTimeout(() => { if (!document.hidden) setI((v) => (v + 1) % list.length); }, 5000);
    return () => window.clearTimeout(t);
  }, [i, list.length]);
  return (
    <div className="st-gal">
      <div className="st-frame">
        {list.map((src, k) => (
          <div key={src} className={'st-slide' + (k === i ? ' is-on' : '')} aria-hidden={k !== i}>
            <img className="st-slide-bg" src={src} alt="" decoding="async" />
            <img className="st-slide-fg" src={src} alt={brand + ' trader at the trading desk, photo ' + (k + 1)} decoding="async" fetchPriority={k === 0 ? 'high' : 'low'} />
          </div>
        ))}
      </div>
      <div className="st-thumbs" role="group" aria-label="Choose a photo">
        {list.map((src, k) => <button key={src} type="button" className={k === i ? 'is-on' : ''} aria-label={'Show photo ' + (k + 1)} aria-pressed={k === i} onClick={() => setI(k)}><img src={src} alt="" loading="lazy" decoding="async" /></button>)}
      </div>
    </div>
  );
}

const DOORS = [
  { to: '/academy', Icon: GraduationCap, t: 'Academy and mentorship', d: 'A clear path from your first quote to a written trading plan, with guidance from traders.' },
  { to: '/traders', Icon: Users, t: 'Our traders', d: 'Meet the people who share the analysis, reviews and lessons.' },
  { to: '/markets', Icon: LineChart, t: 'Live markets', d: 'Crypto prices, daily currency rates and a simple converter.' },
  { to: '/tools', Icon: Calculator, t: 'Trading tools', d: 'Position size, risk to reward, margin and market hours.' },
  { to: '/news', Icon: Newspaper, t: 'News and updates', d: 'Watch world news and read the latest from the group.' },
];

export default function SiteHome() {
  const cfg = useSiteConfig();
  const { hash } = useLocation();
  useEffect(() => { document.title = cfg.brand + ' · Forex academy and traders'; }, [cfg.brand]);
  const old: Record<string, string> = { '#traders': '/traders', '#markets': '/markets', '#news': '/news', '#updates': '/news', '#contact': '/contact' };
  if (old[hash]) return <Navigate to={old[hash]} replace />;
  return (
    <SiteLayout cfg={cfg}>
      <section className="st-hero">
        <div className="st-wrap st-hgrid">
          <div className="st-htext">
            <p className="st-eyebrow">Forex academy · Mentorship · Community</p>
            <h1>Learn. Trade. <span className="st-grad">Grow.</span></h1>
            <p className="st-sub">{cfg.tagline}</p>
            <div className="st-ctas">
              <Link to="/academy" className="st-btn is-solid">Join the academy <ArrowRight size={17} aria-hidden="true" /></Link>
              <Link to="/login" className="st-btn">Client login <ArrowUpRight size={17} aria-hidden="true" /></Link>
            </div>
            <SocialRow links={cfg.socials} size={19} />
          </div>
          <Gallery brand={cfg.brand} extra={cfg.heroImage} />
        </div>
        <Ticker />
      </section>
      <section className="st-sec st-soft">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Start here</p><h2 className="st-h2">Everything you need, one page each.</h2></div>
          <div className="st-doors">
            {DOORS.map(({ to, Icon, t, d }) => (
              <Link key={to} to={to} className="st-door st-rv">
                <span className="st-ic"><Icon size={24} aria-hidden="true" /></span><h3>{t}</h3><p>{d}</p><b>Open <ArrowRight size={15} aria-hidden="true" /></b>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
// yk-eof
