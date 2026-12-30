import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Award, Bookmark, Check, ChevronLeft, ChevronRight, Printer, Search, Volume2, VolumeX } from 'lucide-react';
import { useSiteConfig } from './data';
import { keep } from './consent';
import SiteLayout from './SiteLayout';
import PageHead from './PageHead';
import { ALL_LESSONS, COURSE } from './course/courseData';
import './course.css';

const KEY = 'yk.site.course.v1';
interface State { read: string[]; mark: string[]; quiz: Record<string, number>; at: string }
const EMPTY: State = { read: [], mark: [], quiz: {}, at: ALL_LESSONS[0].id };
function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<State> | null;
    if (!s) return EMPTY;
    const ids = new Set(ALL_LESSONS.map((l) => l.id));
    return {
      read: (s.read ?? []).filter((x) => ids.has(x)), mark: (s.mark ?? []).filter((x) => ids.has(x)),
      quiz: Object.fromEntries(Object.entries(s.quiz ?? {}).filter(([k, v]) => COURSE.some((m) => m.id === k) && typeof v === 'number')),
      at: s.at && ids.has(s.at) ? s.at : EMPTY.at,
    };
  } catch { return EMPTY; }
}
const PASS = 0.75;

function Quiz({ mid, score, onDone }: { mid: string; score: number | undefined; onDone: (pct: number) => void }) {
  const mod = COURSE.find((m) => m.id === mid);
  const [pick, setPick] = useState<number[]>([]);
  const [shown, setShown] = useState(false);
  useEffect(() => { setPick([]); setShown(false); }, [mid]);
  if (!mod) return null;
  const right = pick.filter((p, i) => p === mod.quiz[i]?.a).length;
  return (
    <section className="crs-quiz" aria-label={'Quiz: ' + mod.title}>
      <h3>Quiz: {mod.title}</h3>
      <p className="crs-note">{mod.quiz.length} questions. You need {Math.round(PASS * 100)} percent to pass.{score !== undefined ? ' Your best so far: ' + score + ' percent.' : ''}</p>
      {mod.quiz.map((q, i) => (
        <fieldset key={q.q} disabled={shown}>
          <legend>{i + 1}. {q.q}</legend>
          {q.o.map((o, k) => {
            const cls = shown ? (k === q.a ? 'is-right' : pick[i] === k ? 'is-wrong' : '') : '';
            return <label key={o} className={cls}><input type="radio" name={mid + i} checked={pick[i] === k} onChange={() => setPick((p) => { const n = [...p]; n[i] = k; return n; })} />{o}</label>;
          })}
          {shown && <p className="crs-why">{q.why}</p>}
        </fieldset>
      ))}
      {!shown
        ? <button type="button" className="st-btn is-solid" disabled={pick.filter((x) => x !== undefined).length < mod.quiz.length} onClick={() => { setShown(true); onDone(Math.round((right / mod.quiz.length) * 100)); }}>Check my answers</button>
        : <p className="crs-result" role="status">{right} of {mod.quiz.length} correct, {Math.round((right / mod.quiz.length) * 100)} percent. {right / mod.quiz.length >= PASS ? 'Passed.' : 'Read the explanations, review the lessons and try again.'} <button type="button" className="st-btn st-sm" onClick={() => { setPick([]); setShown(false); }}>Try again</button></p>}
    </section>
  );
}

function Certificate({ name, brand, onClose }: { name: string; brand: string; onClose: () => void }) {
  useEffect(() => { document.body.classList.add('crs-cert-on'); return () => document.body.classList.remove('crs-cert-on'); }, []);
  return (
    <div className="crs-cert-bg" role="dialog" aria-modal="true" aria-label="Certificate">
      <div className="crs-cert">
        <p className="crs-c1">{brand}</p>
        <h2>Certificate of completion</h2>
        <p>This certifies that</p>
        <p className="crs-cn">{name || 'The learner'}</p>
        <p>completed the Forex Trading Course, all {COURSE.length} modules and {ALL_LESSONS.length} lessons, and passed every module quiz.</p>
        <p className="crs-cd">{new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p className="crs-cf">Education only. This is a course completion record, not a licence or financial qualification.</p>
        <div className="crs-no-print"><button type="button" className="st-btn is-solid" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print or save as PDF</button> <button type="button" className="st-btn" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}

export default function CoursePage() {
  const cfg = useSiteConfig();
  const loc = useLocation();
  const [s, setS] = useState<State>(() => { const b = load(); const j = (loc.state as { lesson?: string } | null)?.lesson; return j && ALL_LESSONS.some((l) => l.id === j) ? { ...b, at: j } : b; });
  const [q, setQ] = useState('');
  const [talk, setTalk] = useState(false);
  const [cert, setCert] = useState(false);
  const [name, setName] = useState('');
  const top = useRef<HTMLDivElement | null>(null);
  useEffect(() => { document.title = 'Forex course · ' + cfg.brand; }, [cfg.brand]);
  useEffect(() => { keep(KEY, JSON.stringify(s)); }, [s]);
  useEffect(() => () => { try { window.speechSynthesis?.cancel(); } catch { /* none */ } }, []);

  const idx = Math.max(0, ALL_LESSONS.findIndex((l) => l.id === s.at));
  const cur = ALL_LESSONS[idx];
  const mod = COURSE.find((m) => m.id === cur.m) ?? COURSE[0];
  const done = s.read.length;
  const pct = Math.round((done / ALL_LESSONS.length) * 100);
  const allQuiz = COURSE.every((m) => (s.quiz[m.id] ?? 0) >= PASS * 100);
  const finished = done === ALL_LESSONS.length && allQuiz;
  const go = (id: string): void => { setS((p) => ({ ...p, at: id })); stop(); window.setTimeout(() => top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); };
  const toggle = (k: 'read' | 'mark', id: string): void => setS((p) => ({ ...p, [k]: p[k].includes(id) ? p[k].filter((x) => x !== id) : [...p[k], id] }));
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t.length < 2 ? [] : ALL_LESSONS.filter((l) => l.title.toLowerCase().includes(t) || l.body.join(' ').toLowerCase().includes(t) || l.key.toLowerCase().includes(t)).slice(0, 8);
  }, [q]);
  const canTalk = typeof window !== 'undefined' && 'speechSynthesis' in window;
  function stop(): void { try { window.speechSynthesis?.cancel(); } catch { /* none */ } setTalk(false); }
  const listen = (): void => {
    if (!canTalk) return;
    if (talk) { stop(); return; }
    const u = new SpeechSynthesisUtterance(cur.title + '. ' + cur.body.join(' '));
    u.lang = 'en-GB'; u.rate = 0.95; u.onend = () => setTalk(false); u.onerror = () => setTalk(false);
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); setTalk(true);
  };
  const modDone = (m: typeof mod): number => m.lessons.filter((l) => s.read.includes(l.id)).length;

  return (
    <SiteLayout cfg={cfg}>
      <PageHead eyebrow="Learn" title="The full Forex trading course." lead={`${COURSE.length} modules and ${ALL_LESSONS.length} short lessons, from the basics to going live safely. Free, in plain English, with a quiz after each module.`}>
        <div className="st-prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Course progress"><span>{done} of {ALL_LESSONS.length} lessons read, {pct} percent</span><div className="st-pt"><i style={{ width: pct + '%' }} /></div></div>
      </PageHead>
      <section className="st-sec st-light crs" ref={top as never}>
        <div className="st-wrap crs-grid">
          <aside className="crs-side" aria-label="Course contents">
            <label className="st-search"><Search size={18} aria-hidden="true" /><span className="st-vh">Search the course</span><input type="search" placeholder="Search lessons, for example leverage" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            {q.trim().length >= 2 && <ul className="crs-hits">{hits.length === 0 ? <li className="crs-note">No lesson matches that.</li> : hits.map((l) => <li key={l.id}><button type="button" onClick={() => { go(l.id); setQ(''); }}>{l.title}</button></li>)}</ul>}
            {s.mark.length > 0 && <div className="crs-bm"><h3><Bookmark size={15} aria-hidden="true" /> Bookmarks</h3><ul>{s.mark.map((id) => { const l = ALL_LESSONS.find((x) => x.id === id); return l ? <li key={id}><button type="button" onClick={() => go(id)}>{l.title}</button></li> : null; })}</ul></div>}
            {COURSE.map((m, mi) => (
              <div key={m.id} className="crs-mod">
                <h3><span>{mi + 1}</span>{m.title}<small>{modDone(m)}/{m.lessons.length}{(s.quiz[m.id] ?? -1) >= PASS * 100 ? ' · quiz passed' : ''}</small></h3>
                <ol>{m.lessons.map((l) => <li key={l.id}><button type="button" className={l.id === cur.id ? 'is-on' : ''} aria-current={l.id === cur.id ? 'true' : undefined} onClick={() => go(l.id)}>{s.read.includes(l.id) ? <Check size={15} aria-label="Read" /> : <i aria-hidden="true" />}{l.title}</button></li>)}</ol>
              </div>
            ))}
          </aside>

          <article className="crs-main" aria-live="polite">
            <p className="st-eyebrow">Module {COURSE.indexOf(mod) + 1}: {mod.title}</p>
            <h2 className="st-h2">{cur.title}</h2>
            <p className="crs-meta">Lesson {idx + 1} of {ALL_LESSONS.length} · {cur.mins} min read</p>
            <p className="crs-key"><b>In short:</b> {cur.key}</p>
            <div className="crs-body">{cur.body.map((p) => <p key={p}>{p}</p>)}</div>
            <div className="crs-tools crs-no-print">
              <button type="button" className={'st-btn st-sm' + (s.read.includes(cur.id) ? ' is-solid' : '')} onClick={() => toggle('read', cur.id)}><Check size={15} aria-hidden="true" /> {s.read.includes(cur.id) ? 'Read' : 'Mark as read'}</button>
              <button type="button" className="st-btn st-sm" aria-pressed={s.mark.includes(cur.id)} onClick={() => toggle('mark', cur.id)}><Bookmark size={15} aria-hidden="true" /> {s.mark.includes(cur.id) ? 'Bookmarked' : 'Bookmark'}</button>
              {canTalk && <button type="button" className="st-btn st-sm" aria-pressed={talk} onClick={listen}>{talk ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />} {talk ? 'Stop' : 'Listen'}</button>}
              <button type="button" className="st-btn st-sm" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Print</button>
            </div>
            <div className="crs-nav crs-no-print">
              <button type="button" className="st-btn" disabled={idx === 0} onClick={() => go(ALL_LESSONS[idx - 1].id)}><ChevronLeft size={16} aria-hidden="true" /> Previous</button>
              <button type="button" className="st-btn is-solid" disabled={idx === ALL_LESSONS.length - 1} onClick={() => { if (!s.read.includes(cur.id)) toggle('read', cur.id); go(ALL_LESSONS[idx + 1].id); }}>Next lesson <ChevronRight size={16} aria-hidden="true" /></button>
            </div>
            {mod.lessons[mod.lessons.length - 1].id === cur.id && <div className="crs-no-print"><Quiz mid={mod.id} score={s.quiz[mod.id]} onDone={(p) => setS((x) => ({ ...x, quiz: { ...x.quiz, [mod.id]: Math.max(p, x.quiz[mod.id] ?? 0) } }))} /></div>}
            <aside className="crs-risk">Education only. Trading forex and CFDs is high risk and you can lose all your money. Nothing here is financial advice.</aside>
          </article>
        </div>
        <div className="st-wrap crs-end crs-no-print">
          <Award size={28} aria-hidden="true" />
          {finished
            ? <><h3>You finished the course.</h3><p>Type the name for your certificate. It stays on this device and is not sent anywhere.</p><label className="crs-name"><span className="st-vh">Your name</span><input type="text" maxLength={60} placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} /></label><button type="button" className="st-btn is-solid" onClick={() => setCert(true)}>Show my certificate</button></>
            : <><h3>Certificate of completion</h3><p>Read all {ALL_LESSONS.length} lessons and pass all {COURSE.length} quizzes to unlock a printable certificate. {done} lessons read and {COURSE.filter((m) => (s.quiz[m.id] ?? 0) >= PASS * 100).length} quizzes passed so far.</p></>}
        </div>
      </section>
      {cert && <Certificate name={name.trim()} brand={cfg.brand} onClose={() => setCert(false)} />}
    </SiteLayout>
  );
}
// yk-eof
