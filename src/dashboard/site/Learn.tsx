import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from './data';
import { keep } from './consent';
import SiteLayout from './SiteLayout';
import PageHead from './PageHead';
import { ContinueLesson, Jump, LETTERS } from './PageExtras';
import { FAQ, GLOSSARY, LESSONS, MARKETS } from './learn/content';

const KEY = 'yk.site.read.v1';
function useRead(): [string[], (id: string) => void] {
  const [r, setR] = useState<string[]>(() => { try { const a = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown; return Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } });
  useEffect(() => { keep(KEY, JSON.stringify(r)); }, [r]);
  return [r, (id) => setR((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))];
}

export default function LearnPage() {
  const cfg = useSiteConfig();
  const [read, toggle] = useRead();
  const [open, setOpen] = useState<string>(LESSONS[0]?.id ?? '');
  const [q, setQ] = useState('');
  const [az, setAz] = useState('');
  useEffect(() => { document.title = 'Learn the markets · ' + cfg.brand; }, [cfg.brand]);
  const terms = useMemo(() => { const s = q.trim().toLowerCase(); return GLOSSARY.filter((g) => (!az || g.t.charAt(0).toUpperCase() === az) && (!s || g.t.toLowerCase().includes(s) || g.d.toLowerCase().includes(s))); }, [q, az]);
  const done = LESSONS.filter((l) => read.includes(l.id)).length;
  return (
    <SiteLayout cfg={cfg}>
      <PageHead eyebrow="Learn" title="Understand the markets before you trade them." lead="A short course, a plain-language glossary and answers to the questions beginners ask most.">
        <div className="st-prog" role="progressbar" aria-valuemin={0} aria-valuemax={LESSONS.length} aria-valuenow={done} aria-label="Lessons read"><span>{done} of {LESSONS.length} lessons read</span><div className="st-pt"><i style={{ width: (done / LESSONS.length) * 100 + '%' }} /></div></div>
      </PageHead>
      <Jump items={[['Lessons', '#course'], ['Markets', '#markets-explained'], ['Glossary', '#glossary'], ['Questions', '#faq']]} />

      <section className="st-sec st-light" id="course">
        <div className="st-wrap st-two top">
          <div className="st-rv"><p className="st-eyebrow">The course</p><h2 className="st-h2">Eight lessons, in order.</h2><p className="st-lead">Each takes about five minutes. Tick a lesson when you have read it. If you accept storage, your progress is saved on this device.</p><ContinueLesson read={read} open={setOpen} /> <Link to="/course" className="st-btn is-solid st-sm">Start the full course</Link> <Link to="/tools" className="st-btn st-sm">Open the calculators</Link></div>
          <ol className="st-lessons">
            {LESSONS.map((l, i) => { const isOpen = open === l.id; const isRead = read.includes(l.id); return (
              <li key={l.id} className={isOpen ? 'is-open' : ''}>
                <button type="button" aria-expanded={isOpen} aria-controls={'ls-' + l.id} onClick={() => setOpen(isOpen ? '' : l.id)}>
                  <b>{String(i + 1).padStart(2, '0')}</b><span>{l.title}<small>{l.mins} min read</small></span>
                  {isRead && <Check size={18} aria-label="Read" />}<Plus size={18} aria-hidden="true" className="st-chev" />
                </button>
                <div id={'ls-' + l.id} className="st-lbody" hidden={!isOpen}>
                  {l.body.map((p) => <p key={p}>{p}</p>)}
                  <button type="button" className="st-btn st-sm" onClick={() => toggle(l.id)}>{isRead ? 'Mark as not read' : 'Mark as read'}</button>
                </div>
              </li>
            ); })}
          </ol>
        </div>
      </section>

      <section className="st-sec st-dark" id="markets-explained">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Markets explained</p><h2 className="st-h2">Four markets, four kinds of risk.</h2></div>
          <div className="st-xgrid">
            {MARKETS.map((m, i) => (
              <article key={m.name} className="st-xc st-rv" style={{ transitionDelay: i * 0.07 + 's' }}>
                <h3>{m.name}</h3><p>{m.what}</p>
                <dl><dt>Trades</dt><dd>{m.hours}</dd><dt>Main risk</dt><dd>{m.risk}</dd></dl>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="st-sec st-light" id="glossary">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Glossary</p><h2 className="st-h2">Trading words, in plain English.</h2></div>
          <label className="st-search"><Search size={18} aria-hidden="true" /><span className="st-vh">Search the glossary</span><input type="search" placeholder="Search, for example spread" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <div className="st-filter st-az" role="group" aria-label="Filter by letter">{['', ...LETTERS].map((l) => <button type="button" key={l || 'all'} className={az === l ? 'is-on' : ''} aria-pressed={az === l} onClick={() => setAz(l)}>{l || 'All'}</button>)}</div>
          <dl className="st-gloss">
            {terms.map((g) => <div key={g.t}><dt>{g.t}</dt><dd>{g.d}</dd></div>)}
          </dl>
          {terms.length === 0 && <p className="st-empty">No term matches that. Try a shorter word.</p>}
        </div>
      </section>

      <section className="st-sec st-dark" id="faq">
        <div className="st-wrap st-two top">
          <div className="st-rv"><p className="st-eyebrow">Questions</p><h2 className="st-h2">Straight answers.</h2></div>
          <div className="st-faq">
            {FAQ.map((f) => <details key={f.q}><summary>{f.q}<Plus size={18} aria-hidden="true" /></summary><p>{f.a}</p></details>)}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
// yk-eof
