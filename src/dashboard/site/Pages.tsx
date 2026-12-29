import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LockKeyhole, Mail, Pin, User } from 'lucide-react';
import { usePosts, useSiteConfig } from './data';
import type { Post, Trader } from './data';
import { SocialRow } from './icons';
import LiveNews from './LiveNews';
import LiveForex from './Tv';
import { CryptoTable, FxPanel } from './Markets';
import SiteLayout from './SiteLayout';

const when = (s: string): string => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Team photos shipped with the website. A photo saved in the Website tab wins over these. */
const TEAM = ['almizawee', 'kasad', 'yalerima', 'princeadam'];
export const teamPhoto = (name: string): string => { const n = name.toLowerCase().replace(/[^a-z]/g, ''); const k = TEAM.find((x) => n.includes(x)); return k ? '/team/' + k + (k === 'princeadam' ? '.png' : '.webp') : ''; };

export function TraderCard({ t, i }: { t: Trader; i: number }) {
  const [bad, setBad] = useState(false);
  const photo = t.photo || teamPhoto(t.name);
  return (
    <article className="st-tc st-rv" style={{ transitionDelay: i * 0.08 + 's' }}>
      <div className="st-tp">{photo && !bad ? <img src={photo} alt={t.name} loading="lazy" decoding="async" width={400} height={400} onError={() => setBad(true)} /> : <User size={72} strokeWidth={1.2} aria-hidden="true" />}</div>
      <div className="st-tb"><p className="st-role">{t.role}</p><h3>{t.name}</h3>{t.bio !== '' && <p>{t.bio}</p>}<SocialRow links={t.links} size={17} /></div>
    </article>
  );
}

function Updates({ posts: all, state }: { posts: Post[]; state: 'loading' | 'ok' | 'error' }) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const kinds = Array.from(new Set(all.map((p) => p.kind)));
  const s = q.trim().toLowerCase();
  const posts = all.filter((p) => (!kind || p.kind === kind) && (!s || (p.title + ' ' + p.body).toLowerCase().indexOf(s) >= 0));
  return (
    <>
    <div className="st-tools">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search updates" aria-label="Search updates" />
      {kinds.length > 1 && <div className="st-filter" role="group" aria-label="Filter updates">{['', ...kinds].map((k) => <button type="button" key={k || 'all'} className={kind === k ? 'is-on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{k || 'All'}</button>)}</div>}
    </div>
    <div className="st-posts">
      {state === 'loading' && [0, 1, 2].map((i) => <div key={i} className="st-post st-sk" aria-hidden="true" />)}
      {state === 'error' && <p className="st-empty">Updates could not be loaded right now. Please check again soon.</p>}
      {state === 'ok' && posts.length === 0 && <p className="st-empty">{all.length ? 'No update matches that.' : 'No updates yet. New posts from the traders will appear here.'}</p>}
      {posts.map((p, i) => (
        <article key={p.id} className="st-post st-rv" style={{ transitionDelay: (i % 3) * 0.07 + 's' }}>
          {p.image && <img src={p.image} alt="" loading="lazy" decoding="async" width={600} height={340} />}
          <div className="st-pm"><span className="st-tag">{p.kind}</span>{p.pinned && <span className="st-pin"><Pin size={13} aria-hidden="true" /> Pinned</span>}<time dateTime={p.created_at}>{when(p.created_at)}</time></div>
          <h3>{p.title}</h3>
          {p.body.split(/\n{1,}/).filter(Boolean).map((t, k) => <p key={k}>{t}</p>)}
        </article>
      ))}
    </div>
    </>
  );
}

export function TradersPage() {
  const cfg = useSiteConfig();
  useEffect(() => { document.title = 'Our traders · ' + cfg.brand; }, [cfg.brand]);
  return (
    <SiteLayout cfg={cfg}>
      <section id="traders" className="st-sec st-pg st-dark">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">The traders</p><h2 className="st-h2">Meet the people behind the charts.</h2></div>
          <div className="st-tgrid">{cfg.traders.map((t, i) => <TraderCard key={t.name} t={t} i={i} />)}</div>
          <ul className="st-pillars">
            <li><b>01</b><span><strong>Education first</strong>We explain why we take a trade, not only what we took.</span></li>
            <li><b>02</b><span><strong>Risk before reward</strong>Every idea starts with how much can be lost and where it is wrong.</span></li>
            <li><b>03</b><span><strong>A real community</strong>Clients get a private dashboard, news alarms, a journal and group chat.</span></li>
          </ul>
        </div>
      </section>
    </SiteLayout>
  );
}
export function MarketsPage() {
  const cfg = useSiteConfig();
  useEffect(() => { document.title = 'Markets and exchange rates · ' + cfg.brand; }, [cfg.brand]);
  return (
    <SiteLayout cfg={cfg}>
      <div className="st-pg-fx"><LiveForex /></div>
      <section id="markets" className="st-sec st-light">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Markets</p><h2 className="st-h2">Prices and exchange rates.</h2><p className="st-lead">Real crypto prices with the coins' own logos, and daily currency rates with a converter.</p></div>
          <div className="st-mgrid st-rv"><CryptoTable /><FxPanel /></div>
        </div>
      </section>
    </SiteLayout>
  );
}
export function NewsPage() {
  const cfg = useSiteConfig();
  useEffect(() => { document.title = 'Live TV · ' + cfg.brand; }, [cfg.brand]);
  return (
    <SiteLayout cfg={cfg}>
      <section id="news" className="st-sec st-pg st-dark">
        <div className="st-wrap st-two top">
          <div className="st-rv"><p className="st-eyebrow">Live world news</p><h2 className="st-h2">Watch the news as it breaks.</h2><p className="st-lead">Pick a channel and watch what it is broadcasting right now. Market news moves prices, so many traders keep a screen open on it.</p></div>
          <div className="st-rv" style={{ transitionDelay: '.1s' }}><LiveNews /></div>
        </div>
      </section>
    </SiteLayout>
  );
}
export function UpdatesPage() {
  const cfg = useSiteConfig();
  const { posts, state } = usePosts();
  useEffect(() => { document.title = 'Updates · ' + cfg.brand; }, [cfg.brand]);
  return (
    <SiteLayout cfg={cfg}>
      <section id="updates" className="st-sec st-pg st-dark">
        <div className="st-wrap">
          <div className="st-sh"><p className="st-eyebrow">Updates</p><h2 className="st-h2">Latest from the group.</h2></div>
          <Updates posts={posts} state={state} />
        </div>
      </section>
    </SiteLayout>
  );
}
export function ContactPage() {
  const cfg = useSiteConfig();
  useEffect(() => { document.title = 'Contact · ' + cfg.brand; }, [cfg.brand]);
  return (
    <SiteLayout cfg={cfg}>
      <section id="contact" className="st-sec st-pg st-light">
        <div className="st-wrap st-two">
          <div className="st-rv"><p className="st-eyebrow">Contact</p><h2 className="st-h2">Say hello. Ask for access.</h2></div>
          <div className="st-rv" style={{ transitionDelay: '.1s' }}>
            <p className="st-lead">To become a client, message us on any channel below. An administrator will reply and, if approved, create your login. We will never ask for your bank password or card PIN.</p>
            <SocialRow links={cfg.socials} size={24} all />
            {cfg.email && <a className="st-mail" href={'mailto:' + cfg.email}><Mail size={18} aria-hidden="true" /> {cfg.email}</a>}
            {!cfg.email && Object.keys(cfg.socials).length === 0 && <Link to="/client" className="st-btn is-solid">Client login</Link>}
          </div>
        </div>
      </section>
      <section className="st-sec st-dark st-access">
        <div className="st-wrap st-rv">
          <LockKeyhole size={34} aria-hidden="true" />
          <h2 className="st-h2">Client area</h2>
          <p className="st-lead">Registered clients get a private dashboard. There is no public sign-up: our administrators create your account and give you your login details.</p>
          <div className="st-ctas"><Link to="/client" className="st-btn is-solid">Client login</Link></div>
        </div>
      </section>
    </SiteLayout>
  );
}
// yk-eof
