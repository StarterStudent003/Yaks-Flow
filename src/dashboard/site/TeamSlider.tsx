import { useEffect, useRef, useState } from 'react';
import { User } from 'lucide-react';
import type { Trader } from './data';
import { teamPhoto } from './Pages';

function Face({ t }: { t: Trader }) {
  const [bad, setBad] = useState('');
  const photo = t.photo || teamPhoto(t.name);
  return <div className="st-face">{photo && bad !== photo ? <img src={photo} alt={t.name} decoding="async" width={320} height={320} draggable={false} onError={() => setBad(photo)} /> : <User size={84} strokeWidth={1.1} aria-hidden="true" />}</div>;
}

/** The team in circles, sliding one after another. */
export default function TeamSlider({ traders }: { traders: Trader[] }) {
  const n = traders.length;
  const [at, setAt] = useState({ i: 0, was: -1, back: false });
  const down = useRef<number | null>(null);
  const i = at.i % Math.max(n, 1);
  const go = (to: number, back = false) => setAt({ i: (to + n) % n, was: i, back });
  useEffect(() => {
    if (n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => { if (!document.hidden) setAt((v) => ({ i: (v.i + 1) % n, was: v.i % n, back: false })); }, 3500);
    return () => window.clearInterval(t);
  }, [n]);
  return (
    <div className={'st-slide' + (at.back ? ' is-back' : '')} aria-roledescription="carousel" aria-label="Our team">
      <div className="st-sview"
        onPointerDown={(e) => { down.current = e.clientX; }}
        onPointerUp={(e) => { const from = down.current; down.current = null; if (from === null) return; const d = e.clientX - from; if (Math.abs(d) > 40) go(i + (d < 0 ? 1 : -1), d > 0); }}>
        {traders.map((t, k) => (
          <figure key={t.name} className={'st-man' + (k === i ? ' is-on' : k === at.was ? ' is-was' : '')} aria-hidden={k !== i}>
            <Face t={t} />
            <figcaption><h3>{t.name}</h3><p>{t.role}</p></figcaption>
          </figure>
        ))}
      </div>
      <div className="st-dots">{traders.map((t, k) => <button type="button" key={t.name} className={k === i ? 'is-on' : ''} aria-label={'Show ' + t.name} aria-current={k === i} onClick={() => { if (k !== i) go(k, k < i); }} />)}</div>
    </div>
  );
}
// yk-eof
