import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FAQ, GLOSSARY, LESSONS } from './learn/content';
import { SESSIONS, isOpen, num, positionSize } from './learn/calc';

function useNow(ms: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), ms); return () => window.clearInterval(t); }, [ms]);
  return now;
}

/** Forex week: opens about Sunday 22:00 UTC and closes about Friday 22:00 UTC. */
function weekState(now: Date): { open: boolean; left: number } {
  const day = now.getUTCDay();
  const mins = day * 1440 + now.getUTCHours() * 60 + now.getUTCMinutes();
  const start = 22 * 60; const end = 5 * 1440 + 22 * 60;
  const open = mins >= start && mins < end;
  return { open, left: open ? end - mins : (start - mins + 7 * 1440) % (7 * 1440) };
}

export function TodayStrip() {
  const now = useNow(30000);
  const h = now.getHours();
  const w = weekState(now);
  const d = Math.floor(w.left / 1440); const hr = Math.floor((w.left % 1440) / 60); const mi = w.left % 60;
  return (
    <section className="st-strip st-dark">
      <div className="st-wrap">
        <p className="st-hello"><b>{h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}.</b> {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <ul className="st-sess-chips">{SESSIONS.map((s) => { const o = w.open && isOpen(s, now); return <li key={s.id} className={o ? 'is-open' : ''}>{s.city} <small>{o ? 'open' : 'closed'}</small></li>; })}</ul>
        <p className="st-count">Forex week {w.open ? 'closes' : 'opens'} in about <b>{d > 0 ? d + 'd ' : ''}{hr}h {mi}m</b></p>
      </div>
    </section>
  );
}

function Count({ to }: { to: number }) {
  const [v, setV] = useState(0);
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver((es) => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t: number): void => { const p = Math.min(1, (t - t0) / 1200); setV(Math.round(to * p)); if (p < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [el, to]);
  return <b ref={setEl}>{v}</b>;
}

const TIPS = ['Decide your stop loss before you enter.', 'Risk a small part of the account on any one trade.', 'No setup, no trade.', 'Write down why you entered and why you left.', 'Do not chase a move you missed.', 'A loss inside your plan is a good trade.', 'Check the news calendar before you trade.'];

export default function HomeExtras({ traders, brand, parts, tips: own, faq: ownFaq }: { traders: number; brand: string; parts: Record<string, boolean>; tips: string[]; faq: [string, string][] }) {
  const tips = own.length ? own : TIPS;
  const faq = ownFaq.length ? ownFaq.map(([q, a]) => ({ q, a })) : FAQ.slice(0, 3);
  const day = Math.floor(Date.now() / 86400000);
  const term = GLOSSARY[day % GLOSSARY.length];
  const [tip, setTip] = useState(day % tips.length);
  useEffect(() => { const t = window.setInterval(() => setTip((v) => v + 1), 5000); return () => window.clearInterval(t); }, []);
  const [bal, setBal] = useState('1000'); const [risk, setRisk] = useState('1'); const [stop, setStop] = useState('20');
  const size = positionSize(num(bal), num(risk), num(stop), 10);
  const [said, setSaid] = useState('');
  const share = async (): Promise<void> => {
    const url = window.location.origin;
    try {
      if (navigator.share) await navigator.share({ title: brand, url });
      else { await navigator.clipboard.writeText(url); setSaid('Link copied.'); }
    } catch { /* closed by the visitor */ }
  };
  return (
    <>
      {parts.facts !== false && <section className="st-sec st-light">
        <div className="st-wrap">
          <ul className="st-counts st-rv">
            <li><Count to={traders} /><span>traders in the team</span></li>
            <li><Count to={LESSONS.length} /><span>free lessons</span></li>
            <li><Count to={GLOSSARY.length} /><span>trading words explained</span></li>
          </ul>
          <div className="st-sh st-rv"><p className="st-eyebrow">How it works</p><h2 className="st-h2">Three simple steps.</h2></div>
          <ol className="st-steps">
            <li className="st-rv"><b>1</b><h3>Learn</h3><p>Read the short lessons and try the calculators.</p></li>
            <li className="st-rv"><b>2</b><h3>Talk to us</h3><p>Send a message from the Contact page.</p></li>
            <li className="st-rv"><b>3</b><h3>Join as a client</h3><p>An administrator creates your private login.</p></li>
          </ol>
        </div>
      </section>}
      {parts.cards !== false && <section className="st-sec st-dark">
        <div className="st-wrap st-duo">
          <div className="st-card st-rv"><p className="st-eyebrow">Word of the day</p><h3>{term.t}</h3><p>{term.d}</p><Link to="/learn">See the glossary</Link></div>
          <div className="st-card st-rv"><p className="st-eyebrow">Discipline</p><h3 key={tip} className="st-tip">{tips[tip % tips.length]}</h3><p>A reminder from the trading desk.</p></div>
          <div className="st-card st-rv"><p className="st-eyebrow">Quick lot size</p>
            <div className="st-mini">
              <label>Balance $<input inputMode="decimal" value={bal} onChange={(e) => setBal(e.target.value)} /></label>
              <label>Risk %<input inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} /></label>
              <label>Stop pips<input inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} /></label>
            </div>
            <h3 aria-live="polite">{size ? size.lots.toFixed(2) + ' lots' : 'Fill all three'}</h3><p>For EUR/USD and similar pairs. <Link to="/tools">All calculators</Link></p>
          </div>
        </div>
      </section>}
      {parts.faq !== false && <section className="st-sec st-light">
        <div className="st-wrap">
          <div className="st-sh st-rv"><p className="st-eyebrow">Before you ask</p><h2 className="st-h2">Common questions.</h2></div>
          <div className="st-faq st-rv">{faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
          <p className="st-mid"><button type="button" className="st-btn st-share" onClick={() => { void share(); }}>Share this website</button></p>
          <p className="st-fine st-mid" role="status">{said}</p>
        </div>
      </section>}
    </>
  );
}
// yk-eof
