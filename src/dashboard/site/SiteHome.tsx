import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, LockKeyhole, Mail, Pin } from 'lucide-react';
import { usePosts, useSiteConfig } from './data';
import type { Post, SiteConfig, Trader } from './data';
import { SocialRow } from './icons';
import LiveNews from './LiveNews';
import { CryptoTable, FxPanel, Ticker } from './Markets';
import SiteLayout from './SiteLayout';

const WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const initials = (n: string): string => n.replace(/^dr\.?\s+/i, '').replace(/fx$/i, '').split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase() || 'FX';
const when = (s: string): string => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function HeroArt() {
  // An abstract drawing of a price chart. It is decoration, not data.
  return (
    <svg className="st-art" viewBox="0 0 600 700" role="img" aria-label="Abstract chart drawing" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="stg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <pattern id="stgrid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#fff" strokeOpacity=".07" /></pattern>
      </defs>
      <rect width="600" height="700" fill="url(#stgrid)" />
      <path className="st-area" d="M0 520 L60 470 L110 500 L170 400 L220 430 L280 310 L330 350 L390 230 L450 280 L510 150 L600 110 L600 700 L0 700Z" fill="url(#stg)" />
      <path className="st-line" pathLength="1" d="M0 520 L60 470 L110 500 L170 400 L220 430 L280 310 L330 350 L390 230 L450 280 L510 150 L600 110" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
      <path className="st-line l2" pathLength="1" d="M0 560 L70 540 L130 570 L200 500 L260 520 L320 440 L380 470 L450 380 L520 400 L600 330" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.4" strokeLinejoin="round" />
      {[[110, 500, 40], [220, 430, 60], [330, 350, 50], [450, 280, 70], [510, 150, 60]].map(([x, y, h], i) => (
        <g key={i} className="st-cd" style={{ animationDelay: 0.9 + i * 0.12 + 's' }}><line x1={x} x2={x} y1={y - h} y2={y + h * 0.6} stroke="#fff" strokeOpacity=".55" /><rect x={x - 7} y={y - h * 0.4} width="14" height={h * 0.9} fill={i % 2 ? '#fff' : '#000'} stroke="#fff" strokeOpacity=".8" /></g>
      ))}
    </svg>
  );
}

function Hero({ cfg }: { cfg: SiteConfig }) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let f = 0;
    const on = (): void => { cancelAnimationFrame(f); f = requestAnimationFrame(() => { ref.current?.style.setProperty('--py', String(Math.min(window.scrollY, 900))); }); };
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(f); };
  }, []);
  const n = cfg.traders.length;
  return (
    <section id="top" className="st-hero st-dark" ref={ref}>
      <div className="st-wrap st-hgrid">
        <div className="st-htext">
          <p className="st-eyebrow st-in" style={{ animationDelay: '.05s' }}>Forex traders · Education · Community</p>
          <h1 aria-label={(WORDS[n - 1] ?? String(n)) + ' traders. One discipline.'}>
            <span className="st-line1"><span style={{ animationDelay: '.15s' }}>{WORDS[n - 1] ?? n}</span> <span style={{ animationDelay: '.22s' }}>traders.</span></span>
            <span className="st-line1"><span style={{ animationDelay: '.34s' }}>One</span> <span style={{ animationDelay: '.42s' }}>discipline.</span></span>
          </h1>
          <p className="st-sub st-in" style={{ animationDelay: '.6s' }}>{cfg.tagline}</p>
          <div className="st-ctas st-in" style={{ animationDelay: '.75s' }}>
            <Link to="/login" className="st-btn is-solid">Client login <LockKeyhole size={17} aria-hidden="true" /></Link>
            <a href="#traders" className="st-btn">Meet the traders <ArrowRight size={17} aria-hidden="true" /></a>
          </div>
          <SocialRow links={cfg.socials} size={19} />
        </div>
        <figure className="st-photo">
          <div className="st-frame" style={{ transform: 'translateY(calc(var(--py,0) * -0.04px))' }}>
            {cfg.heroImage ? <img src={cfg.heroImage} alt={cfg.brand} width={600} height={700} decoding="async" fetchPriority="high" /> : <HeroArt />}
            <i className="st-corner tl" /><i className="st-corner tr" /><i className="st-corner bl" /><i className="st-corner br" />
          </div>
          <figcaption>{cfg.traders.map((t) => t.name).join(' · ')}</figcaption>
        </figure>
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

function TraderCard({ t, i }: { t: Trader; i: number }) {
  return (
    <article className="st-tc st-rv" style={{ transitionDelay: i * 0.08 + 's' }}>
      <div className="st-tp">{t.photo ? <img src={t.photo} alt={t.name} loading="lazy" decoding="async" width={400} height={500} /> : <span aria-hidden="true">{initials(t.name)}</span>}</div>
      <div className="st-tb"><p className="st-role">{t.role}</p><h3>{t.name}</h3>{t.bio !== '' && <p>{t.bio}</p>}<SocialRow links={t.links} size={17} /></div>
    </article>
  );
}

function Updates({ posts, state }: { posts: Post[]; state: 'loading' | 'ok' | 'error' }) {
  return (
    <div className="st-posts">
      {state === 'loading' && [0, 1, 2].map((i) => <div key={i} className="st-post st-sk" aria-hidden="true" />)}
      {state === 'error' && <p className="st-empty">Updates could not be loaded right now. Please check again soon.</p>}
      {state === 'ok' && posts.length === 0 && <p className="st-empty">No updates yet. New posts from the traders will appear here.</p>}
      {posts.map((p, i) => (
        <article key={p.id} className="st-post st-rv" style={{ transitionDelay: (i % 3) * 0.07 + 's' }}>
          {p.image && <img src={p.image} alt="" loading="lazy" decoding="async" width={600} height={340} />}
          <div className="st-pm"><span className="st-tag">{p.kind}</span>{p.pinned && <span className="st-pin"><Pin size={13} aria-hidden="true" /> Pinned</span>}<time dateTime={p.created_at}>{when(p.created_at)}</time></div>
          <h3>{p.title}</h3>
          {p.body.split(/\n{1,}/).filter(Boolean).map((t, k) => <p key={k}>{t}</p>)}
        </article>
      ))}
    </div>
  );
}

export default function SiteHome() {
  const cfg = useSiteConfig();
  const { posts, state } = usePosts();
  useEffect(() => { document.title = cfg.brand + ' · Forex traders'; }, [cfg.brand]);
  return (
    <SiteLayout cfg={cfg} home updates={state === 'ok' && posts.length > 0}>
      <Hero cfg={cfg} />
      <About cfg={cfg} />
      <section id="traders" className="st-sec st-dark">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">The traders</p><h2 className="st-h2">Meet the people behind the charts.</h2></div>
          <div className="st-tgrid">{cfg.traders.map((t, i) => <TraderCard key={t.name} t={t} i={i} />)}</div>
        </div>
      </section>
      <section id="markets" className="st-sec st-light">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Markets</p><h2 className="st-h2">Prices and exchange rates.</h2><p className="st-lead">Real crypto prices with the coins' own logos, and daily currency rates with a converter.</p></div>
          <div className="st-mgrid st-rv"><CryptoTable /><FxPanel /></div>
        </div>
      </section>
      <section id="news" className="st-sec st-dark">
        <div className="st-wrap st-two top">
          <div className="st-rv"><p className="st-eyebrow">Live world news</p><h2 className="st-h2">Watch the news as it breaks.</h2><p className="st-lead">Pick a channel and watch what it is broadcasting right now. Market news moves prices, so many traders keep a screen open on it.</p></div>
          <div className="st-rv" style={{ transitionDelay: '.1s' }}><LiveNews /></div>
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
      {state === 'ok' && posts.length > 0 && <section id="updates" className="st-sec st-dark">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Updates</p><h2 className="st-h2">Latest from the group.</h2></div>
          <Updates posts={posts} state={state} />
        </div>
      </section>}
      <section className="st-sec st-dark st-access">
        <div className="st-wrap st-rv">
          <LockKeyhole size={34} aria-hidden="true" />
          <h2 className="st-h2">Client area</h2>
          <p className="st-lead">Registered clients get a private dashboard. There is no public sign-up: our administrators create your account and give you your login details. Already have them?</p>
          <div className="st-ctas"><Link to="/login" className="st-btn is-solid">Client login <ArrowUpRight size={17} aria-hidden="true" /></Link><a href="#contact" className="st-btn">How to get access</a></div>
        </div>
      </section>
      <section id="contact" className="st-sec st-light">
        <div className="st-wrap st-two">
          <div className="st-rv"><p className="st-eyebrow">Contact</p><h2 className="st-h2">Say hello. Ask for access.</h2></div>
          <div className="st-rv" style={{ transitionDelay: '.1s' }}>
            <p className="st-lead">To become a client, message us on any channel below. An administrator will reply and, if approved, create your login. We will never ask for your bank password or card PIN.</p>
            <SocialRow links={cfg.socials} size={24} />
            {cfg.email && <a className="st-mail" href={'mailto:' + cfg.email}><Mail size={18} aria-hidden="true" /> {cfg.email}</a>}
            {!cfg.email && Object.keys(cfg.socials).length === 0 && <Link to="/login" className="st-btn is-solid">Client login <ArrowUpRight size={17} aria-hidden="true" /></Link>}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
// yk-eof
