import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SiteConfig } from './data';
import { pairs } from './manage';
import type { Sections } from './manage';
import { keep } from './consent';
import { safeUrl } from './icons';
import { useCoins } from './market';
import { GLOSSARY, LESSONS } from './learn/content';

const NEXT: Record<string, [string, string][]> = {
  '/traders': [['/markets', 'See live markets'], ['/contact', 'Talk to the team']],
  '/markets': [['/tools', 'Plan your risk'], ['/news', 'Watch market news']],
  '/learn': [['/tools', 'Try the calculators'], ['/markets', 'See live markets']],
  '/tools': [['/learn', 'Read the lessons'], ['/markets', 'See live markets']],
  '/news': [['/markets', 'See live markets'], ['/updates', 'Read team updates']],
  '/updates': [['/traders', 'Meet the traders'], ['/contact', 'Contact us']],
  '/contact': [['/learn', 'Start learning'], ['/traders', 'Meet the traders']],
};
const jump = (sel: string, n = 0): void => { document.querySelectorAll(sel)[n]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

/** A row of buttons that scrolls to parts of a long page. */
export function Jump({ items }: { items: [string, string, number?][] }) {
  return <nav className="st-jump" aria-label="On this page">{items.map(([label, sel, n]) => <button type="button" key={label} onClick={() => jump(sel, n)}>{label}</button>)}</nav>;
}

function Mood() {
  const { data } = useCoins();
  const seen = (data ?? []).filter((c) => c.change !== null);
  if (seen.length === 0) return null;
  const up = seen.filter((c) => (c.change ?? 0) >= 0).length;
  const pct = Math.round((up / seen.length) * 100);
  return (
    <section className="st-sec st-dark"><div className="st-wrap st-rv">
      <p className="st-eyebrow">Crypto market mood</p>
      <h2 className="st-h2">{up} of the top {seen.length} coins are up today.</h2>
      <div className="st-mood" role="img" aria-label={pct + ' percent up'}><i style={{ width: pct + '%' }} /></div>
      <p className="st-fine">Counted from the 24 hour change. It describes the past day only and is not a signal to buy or sell.</p>
    </div></section>
  );
}

const QUIZ: { q: string; a: string[]; right: number }[] = [
  { q: 'In EUR/USD, which is the base currency?', a: ['US dollar', 'Euro'], right: 1 },
  { q: 'For most pairs, one pip is', a: ['0.0001', '0.01'], right: 0 },
  { q: 'Leverage makes', a: ['only gains larger', 'gains and losses larger'], right: 1 },
  { q: 'After losing 50%, what gain gets you back?', a: ['100%', '50%'], right: 0 },
  { q: 'A stop loss should be decided', a: ['before you enter', 'after price moves against you'], right: 0 },
];
function Quiz() {
  const [at, setAt] = useState(0); const [score, setScore] = useState(0);
  const q = QUIZ[at];
  return (
    <section className="st-sec st-light"><div className="st-wrap">
      <div className="st-card st-rv"><p className="st-eyebrow">Quick quiz</p>
        {q ? <><h3>{at + 1}. {q.q}</h3><div className="st-chipset">{q.a.map((a, i) => <button type="button" key={a} onClick={() => { if (i === q.right) setScore(score + 1); setAt(at + 1); }}>{a}</button>)}</div></>
          : <><h3>You scored {score} of {QUIZ.length}.</h3><p>{score === QUIZ.length ? 'Excellent. Keep that discipline.' : 'Read the lessons again, then retry.'}</p><div className="st-chipset"><button type="button" onClick={() => { setAt(0); setScore(0); }}>Try again</button></div></>}
      </div>
    </div></section>
  );
}

function Plan() {
  const KEY = 'yk.site.plan.v1';
  const [t, setT] = useState(() => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } });
  useEffect(() => { keep(KEY, t); }, [t]);
  return (
    <section className="st-sec st-dark st-plan"><div className="st-wrap st-duo">
      <div className="st-card st-rv"><p className="st-eyebrow">My trading plan</p><h3>Write it before you trade.</h3>
        <textarea rows={7} value={t} maxLength={3000} onChange={(e) => setT(e.target.value)} placeholder="Pairs I trade, when I trade, how much I risk, when I stop." aria-label="My trading plan" />
        <p>Saved on this device only, and only if you accepted storage.</p></div>
      <div className="st-card st-rv"><p className="st-eyebrow">Pip values</p><h3>One pip, three sizes.</h3>
        <table className="st-table"><thead><tr><th>Lot</th><th>Units</th><th>One pip</th></tr></thead>
          <tbody><tr><td>Standard</td><td>100,000</td><td>$10</td></tr><tr><td>Mini</td><td>10,000</td><td>$1</td></tr><tr><td>Micro</td><td>1,000</td><td>$0.10</td></tr></tbody></table>
        <p>For pairs quoted in US dollars, such as EUR/USD.</p></div>
    </div></section>
  );
}

const RULES: [string, string][] = [['We explain', 'Ideas come with the reason and the point where they are wrong.'], ['No promises', 'Nobody can guarantee profit. Anyone who does should not be trusted.'], ['Your money stays yours', 'We will never ask for your bank password, card PIN or one time code.'], ['Respect', 'Members treat each other with patience, whatever their level.']];
function Conduct({ text }: { text: string }) {
  const own = pairs(text);
  const rules = own.length ? own : RULES;
  return (
    <section className="st-sec st-light"><div className="st-wrap">
      <div className="st-sh st-rv"><p className="st-eyebrow">Our code</p><h2 className="st-h2">What you can expect from us.</h2></div>
      <div className="st-faq st-rv">{rules.map(([h, p]) => <details key={h}><summary>{h}</summary><p>{p}</p></details>)}</div>
    </div></section>
  );
}

function Compose({ cfg }: { cfg: SiteConfig }) {
  const [name, setName] = useState(''); const [topic, setTopic] = useState('Becoming a client'); const [said, setSaid] = useState('');
  const wa = safeUrl(cfg.socials.whatsapp);
  const text = 'Hello ' + cfg.brand + (name ? ', my name is ' + name : '') + '. I am asking about: ' + topic + '.';
  const send = async (): Promise<void> => {
    if (wa) { window.open(wa + (wa.indexOf('?') < 0 ? '?' : '&') + 'text=' + encodeURIComponent(text), '_blank', 'noopener'); return; }
    try { await navigator.clipboard.writeText(text); setSaid('Message copied. Paste it to us on any channel.'); } catch { setSaid(text); }
  };
  return (
    <section className="st-sec st-dark"><div className="st-wrap st-duo">
      <div className="st-card st-rv"><p className="st-eyebrow">Write to us</p><h3>Your message, ready in seconds.</h3>
        <div className="st-mini"><label>Your name<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
          <label>About<select value={topic} onChange={(e) => setTopic(e.target.value)}><option>Becoming a client</option><option>Learning forex</option><option>My account</option><option>Something else</option></select></label></div>
        <button type="button" className="st-btn is-solid" onClick={() => { void send(); }}>{wa ? 'Send on WhatsApp' : 'Copy message'}</button>
        <p role="status">{said}</p></div>
      <div className="st-card st-rv"><p className="st-eyebrow">Stay safe</p><h3>Watch out for impostors.</h3>
        <ul className="st-safe"><li>Check that the account is one linked on this website.</li><li>Never send money to a personal account because of a message.</li><li>Never share a password or a one time code.</li><li>Ignore promises of fixed or guaranteed returns.</li></ul></div>
    </div></section>
  );
}

export default function PageExtras({ path, cfg, sections }: { path: string; cfg: SiteConfig; sections: Sections }) {
  if (!NEXT[path]) return null;
  const next = NEXT[path].filter(([to]) => sections.pages[to.slice(1)] !== false);
  return (
    <>
      {path === '/markets' && <Mood />}
      {path === '/learn' && <Quiz />}
      {path === '/tools' && <Plan />}
      {path === '/traders' && <Conduct text={sections.rules} />}
      {path === '/contact' && <Compose cfg={cfg} />}
      <nav className="st-next st-dark" aria-label="Where next"><div className="st-wrap">{next.map(([to, label]) => <Link key={to} to={to} className="st-rv"><small>Next</small><b>{label}</b></Link>)}</div></nav>
    </>
  );
}

/** Opens the first lesson the visitor has not read yet. */
export function ContinueLesson({ read, open }: { read: string[]; open: (id: string) => void }) {
  const l = LESSONS.find((x) => read.indexOf(x.id) < 0);
  if (!l) return <p className="st-fine">You have read every lesson.</p>;
  return <button type="button" className="st-btn st-sm" onClick={() => { open(l.id); window.setTimeout(() => jump('#ls-' + l.id), 60); }}>Continue: {l.title}</button>;
}

export const LETTERS = Array.from(new Set(GLOSSARY.map((g) => g.t.charAt(0).toUpperCase()))).sort();
// yk-eof
