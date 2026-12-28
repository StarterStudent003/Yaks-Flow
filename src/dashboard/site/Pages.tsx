import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, GraduationCap, LineChart, LockKeyhole, Mail, Pin, ShieldCheck, Users } from 'lucide-react';
import { usePosts, useSiteConfig } from './data';
import type { Post, Trader } from './data';
import { SocialRow } from './icons';
import LiveNews from './LiveNews';
import { CryptoTable, FxPanel } from './Markets';
import PageHead from './PageHead';
import SiteLayout from './SiteLayout';
import { LESSONS } from './learn/content';

const when = (s: string): string => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function useTitle(t: string, brand: string): void { useEffect(() => { document.title = t + ' · ' + brand; }, [t, brand]); }

function TraderCard({ t }: { t: Trader }) {
  return (
    <article className="st-tc st-rv">
      <div className={'st-tp' + (t.photo ? '' : ' is-logo')}><img src={t.photo || '/yaks-web.webp'} alt={t.photo ? t.name : ''} loading="lazy" decoding="async" width={400} height={500} /></div>
      <div className="st-tb"><p className="st-role">{t.role}</p><h3>{t.name}</h3>{t.bio !== '' && <p>{t.bio}</p>}<SocialRow links={t.links} size={17} /></div>
    </article>
  );
}

export function TradersPage() {
  const cfg = useSiteConfig();
  useTitle('Our traders', cfg.brand);
  return (
    <SiteLayout cfg={cfg}>
      <PageHead eyebrow="The traders" title="Meet the people behind the charts." lead={cfg.about} />
      <section className="st-sec st-soft">
        <div className="st-wrap"><div className="st-tgrid">{cfg.traders.map((t) => <TraderCard key={t.name} t={t} />)}</div></div>
      </section>
      <section className="st-sec">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">How we work</p><h2 className="st-h2">Markets are noisy. We keep it simple.</h2></div>
          <div className="st-trio">
            <div className="st-card st-rv"><span className="st-ic"><GraduationCap size={24} aria-hidden="true" /></span><h3>Education first</h3><p>We explain why we take a trade, not only what we took.</p></div>
            <div className="st-card st-rv"><span className="st-ic"><ShieldCheck size={24} aria-hidden="true" /></span><h3>Risk before reward</h3><p>Every idea starts with how much can be lost and where it is wrong.</p></div>
            <div className="st-card st-rv"><span className="st-ic"><Users size={24} aria-hidden="true" /></span><h3>A real community</h3><p>Clients get a private dashboard, news alarms, a journal and group chat.</p></div>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}

const PROGRAMS = [
  { name: 'Foundation', for: 'For complete beginners', Icon: GraduationCap, items: ['How the forex market works', 'Reading quotes, pips, lots and leverage', 'Sessions, spreads and order types', 'Setting up and practising on a demo account'] },
  { name: 'Strategy and analysis', for: 'For traders who know the basics', Icon: LineChart, items: ['Candlesticks and market structure', 'Support, resistance and trend', 'News and the economic calendar', 'Building and testing a written plan'] },
  { name: 'Mentorship', for: 'For traders who want guidance', Icon: Users, items: ['Trade reviews with feedback', 'Risk and position sizing on your own plan', 'Journal review and trading psychology', 'Questions answered in the client community'] },
];

export function AcademyPage() {
  const cfg = useSiteConfig();
  useTitle('Academy and mentorship', cfg.brand);
  return (
    <SiteLayout cfg={cfg}>
      <PageHead eyebrow="Forex academy" title="From first lesson to a plan you can follow." lead="Three mentorship programs, a structured course and free tools. No promises of profit, only proper training.">
        <div className="st-ctas"><Link to="/contact" className="st-btn is-solid">Ask to join <ArrowRight size={17} aria-hidden="true" /></Link><Link to="/learn" className="st-btn">Start the free course</Link></div>
      </PageHead>
      <section className="st-sec st-soft">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Mentorship programs</p><h2 className="st-h2">Choose where you are today.</h2></div>
          <div className="st-trio">
            {PROGRAMS.map(({ name, for: who, Icon, items }, i) => (
              <article key={name} className={'st-card st-prg st-rv' + (i === 2 ? ' is-top' : '')}>
                <span className="st-ic"><Icon size={24} aria-hidden="true" /></span>
                <h3>{name}</h3><p>{who}</p>
                <ul>{items.map((x) => <li key={x}><Check size={17} aria-hidden="true" />{x}</li>)}</ul>
                <Link to="/contact" className="st-btn is-solid">Ask about this program</Link>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="st-sec">
        <div className="st-wrap st-two">
          <div className="st-rv"><p className="st-eyebrow">The course</p><h2 className="st-h2">What you will study.</h2><p className="st-lead">Read the lessons free, in order, and tick each one when you finish.</p><Link to="/learn" className="st-btn">Open the lessons <ArrowRight size={17} aria-hidden="true" /></Link></div>
          <ol className="st-path">{LESSONS.map((l, i) => <li key={l.id} className="st-rv"><b>{i + 1}</b><span>{l.title}<small>{l.mins} min read</small></span></li>)}</ol>
        </div>
      </section>
      <section className="st-sec st-soft">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">How to join</p><h2 className="st-h2">Three simple steps.</h2></div>
          <div className="st-trio">
            <div className="st-card st-rv"><h3>1. Message us</h3><p>Tell us your experience and the program you are interested in.</p></div>
            <div className="st-card st-rv"><h3>2. We reply</h3><p>An administrator explains the schedule and terms before you commit.</p></div>
            <div className="st-card st-rv"><h3>3. Get your login</h3><p>If approved, we create your private client account.</p></div>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}

export function MarketsPage() {
  const cfg = useSiteConfig();
  useTitle('Markets', cfg.brand);
  return (
    <SiteLayout cfg={cfg}>
      <PageHead eyebrow="Markets" title="Prices and exchange rates." lead="Crypto prices with the coins' own logos, and daily currency rates with a converter." />
      <section className="st-sec st-soft"><div className="st-wrap"><div className="st-mgrid"><CryptoTable /><FxPanel /></div></div></section>
    </SiteLayout>
  );
}

function Updates({ posts }: { posts: Post[] }) {
  return (
    <div className="st-posts">
      {posts.map((p) => (
        <article key={p.id} className="st-post">
          {p.image && <img src={p.image} alt="" loading="lazy" decoding="async" width={600} height={340} />}
          <div className="st-pm"><span className="st-tag">{p.kind}</span>{p.pinned && <span className="st-pin"><Pin size={13} aria-hidden="true" /> Pinned</span>}<time dateTime={p.created_at}>{when(p.created_at)}</time></div>
          <h3>{p.title}</h3>
          {p.body.split(/\n{1,}/).filter(Boolean).map((t, k) => <p key={k}>{t}</p>)}
        </article>
      ))}
    </div>
  );
}

export function NewsPage() {
  const cfg = useSiteConfig();
  const { posts, state } = usePosts();
  useTitle('News and updates', cfg.brand);
  return (
    <SiteLayout cfg={cfg}>
      <PageHead eyebrow="Live world news" title="Watch the news as it breaks." lead="Market news moves prices, so many traders keep a screen open on it. Pick a channel below." />
      <section className="st-sec st-soft"><div className="st-wrap st-narrow"><LiveNews /></div></section>
      <section className="st-sec">
        <div className="st-wrap">
          <div className="st-sh"><p className="st-eyebrow">Updates</p><h2 className="st-h2">From our traders.</h2></div>
          {state === 'loading' && <p className="st-empty">Loading updates…</p>}
          {state === 'error' && <p className="st-empty">Updates could not be loaded right now. Please check again soon.</p>}
          {state === 'ok' && posts.length === 0 && <p className="st-empty">No updates yet. New posts from the traders will appear here.</p>}
          <Updates posts={posts} />
        </div>
      </section>
    </SiteLayout>
  );
}

export function ContactPage() {
  const cfg = useSiteConfig();
  useTitle('Contact', cfg.brand);
  const none = !cfg.email && Object.keys(cfg.socials).length === 0;
  return (
    <SiteLayout cfg={cfg}>
      <PageHead eyebrow="Contact" title="Say hello. Ask for access." lead="To join a program or become a client, message us. An administrator will reply and, if approved, create your login." />
      <section className="st-sec st-soft">
        <div className="st-wrap st-two">
          <div className="st-card st-rv">
            <span className="st-ic"><Mail size={24} aria-hidden="true" /></span><h3>Reach us</h3>
            <p>{none ? 'Our contact channels will appear here soon.' : 'Choose any channel below.'}</p>
            <SocialRow links={cfg.socials} size={22} />
            {cfg.email && <a className="st-mail" href={'mailto:' + cfg.email}>{cfg.email}</a>}
          </div>
          <div className="st-card st-rv">
            <span className="st-ic"><LockKeyhole size={24} aria-hidden="true" /></span><h3>Client area</h3>
            <p>There is no public sign-up. We will never ask for your bank password or card PIN.</p>
            <Link to="/login" className="st-btn is-solid">Client login <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
// yk-eof
