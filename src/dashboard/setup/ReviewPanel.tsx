import { Check, CircleAlert, Lock, RotateCcw, TriangleAlert } from 'lucide-react';
import type { DayRecord, Setup, Settings } from './types';
import { REVIEW_ITEMS } from './config';
import { validateSetup } from './calc';
import { setSetupStatus, updateSetup } from './store';

interface Props { date: string; day: DayRecord | undefined; settings: Settings; }

function Card({ date, s, settings, bias }: { date: string; s: Setup; settings: Settings; bias: DayRecord['analysis']['bias'] }) {
  const v = validateSetup(s, settings, bias);
  const locked = s.status === 'confirmed';
  const manualDone = REVIEW_ITEMS.every((r) => s.review.includes(r.id));
  const ready = v.blockers.length === 0 && manualDone;
  const toggle = (id: string) => updateSetup(date, s.id, { review: s.review.includes(id) ? s.review.filter((x) => x !== id) : [...s.review, id] });

  return (
    <div className={'yk-panel ' + (locked ? 'yk-t-purple' : 'yk-t-aqua') + ' ds-rev'}>
      <div className="yk-panel-head">
        <h2><i className="yk-dot" aria-hidden="true" />{s.pair.slice(0, 3) + '/' + s.pair.slice(3)} {s.direction} · {s.timeframe}</h2>
        <span className={'ds-status s-' + (s.status === 'draft' ? 'in-progress' : s.status)}>{s.status === 'draft' ? 'Draft' : s.status === 'completed' ? 'Completed' : 'Confirmed'}</span>
      </div>

      <div className="ds-metrics">
        <div><span>Entry</span><strong>{s.entry || '—'}</strong></div>
        <div><span>Stop-loss</span><strong>{s.stopLoss || '—'}</strong></div>
        <div><span>Take-profit</span><strong>{s.takeProfit || '—'}</strong></div>
        <div><span>Risk : reward</span><strong>{v.metrics.rr !== null ? '1 : ' + v.metrics.rr.toFixed(2) : '—'}</strong></div>
        <div className="is-key"><span>Size</span><strong>{v.metrics.lots !== null ? v.metrics.lots.toFixed(2) + ' lot' : '—'}</strong></div>
      </div>

      {locked ? (
        <div className="ds-lock">
          <Lock size={16} aria-hidden="true" />
          <span>Confirmed {s.confirmedAt ? new Date(s.confirmedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}. Saved as a record for Analysis Perfecta.</span>
          <button type="button" className="ds-btn" onClick={() => setSetupStatus(date, s.id, 'draft', 'Reopened')}><RotateCcw size={16} aria-hidden="true" /> Reopen</button>
        </div>
      ) : (
        <>
          <ul className="ds-issues">
            {v.blockers.length === 0 && <li className="is-ok"><Check size={16} aria-hidden="true" />Levels, risk and reasoning are valid</li>}
            {v.blockers.map((i) => <li key={i.id} className="is-err"><CircleAlert size={16} aria-hidden="true" />{i.text}</li>)}
            {v.warnings.map((i) => <li key={i.id} className="is-warn"><TriangleAlert size={16} aria-hidden="true" />{i.text}</li>)}
            {s.attachments.length === 0 && <li className="is-warn"><TriangleAlert size={16} aria-hidden="true" />No chart screenshot attached.</li>}
          </ul>
          <div className="ds-items">
            {REVIEW_ITEMS.map((r) => (
              <label key={r.id} className={'ds-check ds-box' + (s.review.includes(r.id) ? ' is-on' : '')}>
                <input type="checkbox" checked={s.review.includes(r.id)} onChange={() => toggle(r.id)} />
                <span>{r.label}</span>
              </label>
            ))}
          </div>
          <div className="ds-actions">
            <button type="button" className="yk-btn" disabled={!ready} onClick={() => setSetupStatus(date, s.id, 'confirmed', 'Confirmed')}>
              <Check size={16} aria-hidden="true" /> Confirm setup
            </button>
            {!ready && <span className="ds-muted">Clear the issues and tick every box to confirm.</span>}
          </div>
        </>
      )}
    </div>
  );
}

export default function ReviewPanel({ date, day, settings }: Props) {
  const setups = day?.setups ?? [];
  if (setups.length === 0) {
    return <div className="yk-panel yk-t-silver"><div className="yk-empty"><span>No setups to review. Add one in the Setups tab.</span></div></div>;
  }
  return (
    <div className="ds-revlist">
      {setups.map((s) => <Card key={s.id} date={date} s={s} settings={settings} bias={day?.analysis.bias ?? ''} />)}
    </div>
  );
}
// yk-eof
