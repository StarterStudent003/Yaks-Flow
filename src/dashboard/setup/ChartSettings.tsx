import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Settings2 } from 'lucide-react';
import { BACKGROUNDS, TIMEZONES, resetChartPrefs, setChartPrefs, useChartPrefs } from './chartprefs';
import './chartset.css';

function Tog({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={'cs-tog' + (on ? ' is-on' : '')} onClick={() => onChange(!on)}>
      <span>{label}</span><i aria-hidden="true" />
    </button>
  );
}

export default function ChartSettings() {
  const p = useChartPrefs();
  const [open, setOpen] = useState<boolean>(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number }>({ top: 60, right: 12 });
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btn.current?.getBoundingClientRect();
      if (r) setPos({ top: Math.max(8, Math.min(Math.round(r.bottom + 8), window.innerHeight - 300)), right: Math.max(8, Math.round(window.innerWidth - r.right)) });
    };
    place();
    window.addEventListener('resize', place);
    const down = (e: PointerEvent) => {
      const n = e.target as Node;
      if ((box.current && box.current.contains(n)) || (pop.current && pop.current.contains(n))) return;
      setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', down); window.removeEventListener('keydown', key, true); window.removeEventListener('resize', place); };
  }, [open]);
  const custom = p.bg !== 'auto' && !BACKGROUNDS.some((b) => b.v.toLowerCase() === p.bg.toLowerCase());
  return (
    <div className="cs-wrap" ref={box}>
      <button type="button" ref={btn} className="cs-btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        <Settings2 size={16} aria-hidden="true" /><span>Chart settings</span>
      </button>
      {open && createPortal(
        <div className="cs-pop" ref={pop} style={{ top: pos.top, right: pos.right, maxHeight: 'calc(100dvh - ' + (pos.top + 12) + 'px)' }} role="dialog" aria-label="Chart settings">
          <h3>Canvas colour</h3>
          <div className="cs-sw" role="group" aria-label="Canvas colour">
            {BACKGROUNDS.map((b) => (
              <button key={b.v} type="button" title={b.l} aria-label={b.l} aria-pressed={p.bg.toLowerCase() === b.v.toLowerCase()}
                className={'cs-chip' + (p.bg.toLowerCase() === b.v.toLowerCase() ? ' is-on' : '') + (b.v === 'auto' ? ' is-auto' : '')}
                style={b.v === 'auto' ? undefined : { background: b.v }} onClick={() => setChartPrefs({ bg: b.v })} />
            ))}
            <label className={'cs-chip cs-custom' + (custom ? ' is-on' : '')} title="Pick any colour" style={custom ? { background: p.bg } : undefined}>
              <input type="color" aria-label="Custom canvas colour" value={p.bg === 'auto' ? '#17171D' : p.bg} onChange={(e) => setChartPrefs({ bg: e.target.value })} />
            </label>
          </div>
          <h3>Grid lines</h3>
          <div className="cs-seg" role="group" aria-label="Grid lines">
            {(['auto', 'off', 'soft', 'strong'] as const).map((g) => (
              <button key={g} type="button" aria-pressed={p.grid === g} className={p.grid === g ? 'is-on' : ''} onClick={() => setChartPrefs({ grid: g })}>{g === 'auto' ? 'Auto' : g[0].toUpperCase() + g.slice(1)}</button>
            ))}
          </div>
          <h3>Show</h3>
          <div className="cs-grid">
            <Tog on={p.volume} label="Volume" onChange={(v) => setChartPrefs({ volume: v })} />
            <Tog on={p.rsi} label="RSI" onChange={(v) => setChartPrefs({ rsi: v })} />
            <Tog on={p.macd} label="MACD" onChange={(v) => setChartPrefs({ macd: v })} />
            <Tog on={p.bands} label="Bollinger bands" onChange={(v) => setChartPrefs({ bands: v })} />
            <Tog on={p.details} label="Symbol details" onChange={(v) => setChartPrefs({ details: v })} />
            <Tog on={p.calendar} label="Economic calendar" onChange={(v) => setChartPrefs({ calendar: v })} />
            <Tog on={p.hotlist} label="Top movers" onChange={(v) => setChartPrefs({ hotlist: v })} />
            <Tog on={p.own} label="Chart's own symbol box" onChange={(v) => setChartPrefs({ own: v })} />
          </div>
          <h3>Time zone</h3>
          <select className="yk-in" aria-label="Time zone" value={p.tz} onChange={(e) => setChartPrefs({ tz: e.target.value })}>
            {TIMEZONES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
          </select>
          <p className="cs-note">Changing these reloads the chart once. Candle colours and more are in the chart's own settings: right-click the chart, then Settings.</p>
          <button type="button" className="cs-reset" onClick={resetChartPrefs}>Reset chart settings</button>
        </div>,
        document.fullscreenElement ?? document.querySelector('.yk-dash') ?? document.body,
      )}
    </div>
  );
}
// yk-eof
