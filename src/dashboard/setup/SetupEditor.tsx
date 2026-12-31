import { MASK, masked } from '../smart/privacy/mask';
import { Copy, Lock, Trash2, TriangleAlert, CircleAlert, RotateCcw, Check } from 'lucide-react';
import type { Bias, Direction, Setup, Settings } from './types';
import { CONDITIONS, SETUP_CHECKS, SETUP_TYPES, TIMEFRAMES } from './config';
import { validateSetup } from './calc';
import { deleteSetup, duplicateSetup, restoreVersion, saveVersion, setSetupStatus, updateSetup, useSetupStore } from './store';
import { Field, Seg } from './ui';
import Thumbs from './Thumbs';
import PairPicker from './PairPicker';
import RrHelper from './RrHelper';

interface Props { date: string; setup: Setup; settings: Settings; bias: Bias; onPick: (id: string | null) => void; }

function money(n: number | null, cur: string): string {
  if (n === null) return '—';
  if (masked()) return MASK;
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur }).format(n); } catch { return n.toFixed(2) + ' ' + cur; }
}

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export default function SetupEditor({ date, setup: s, settings, bias, onPick }: Props) {
  const store = useSetupStore();
  const v = validateSetup(s, settings, bias);
  const m = v.metrics;
  const locked = s.status === 'confirmed';
  const set = (patch: Partial<Setup>) => updateSetup(date, s.id, patch);
  const versions = store.versions.filter((x) => x.setupId === s.id).slice().reverse();

  const remove = () => {
    if (window.confirm('Delete this setup? Its saved versions stay in history.')) { deleteSetup(date, s.id); onPick(null); }
  };

  return (
    <div className="yk-panel yk-t-purple ds-editor">
      <div className="yk-panel-head">
        <h2><i className="yk-dot" aria-hidden="true" />{s.pair.slice(0, 3) + '/' + s.pair.slice(3)} {s.direction}</h2>
        <span className={'ds-status s-' + (s.status === 'draft' ? 'in-progress' : s.status)}>{s.status === 'draft' ? 'Draft' : s.status === 'completed' ? 'Completed' : 'Confirmed'}</span>
      </div>

      {locked && (
        <div className="ds-lock">
          <Lock size={16} aria-hidden="true" />
          <span>Confirmed and locked. Reopen it to make changes.</span>
          <button type="button" className="ds-btn" onClick={() => setSetupStatus(date, s.id, 'draft', 'Reopened')}><RotateCcw size={16} aria-hidden="true" /> Reopen</button>
        </div>
      )}

      <fieldset className="ds-set" disabled={locked}>
        <div className="ds-form">
          <div className="ds-field">
            <span className="ds-label">Pair</span>
            <PairPicker value={s.pair} disabled={locked} onChange={(p) => set({ pair: p, convRate: '' })} />
          </div>
          <Field label="Timeframe">
            <select className="ds-in" value={s.timeframe} onChange={(e) => set({ timeframe: e.target.value })}>
              {TIMEFRAMES.map((t) => <option key={t.label} value={t.label}>{t.label}</option>)}
            </select>
          </Field>
          <div className="ds-field">
            <span className="ds-label">Direction</span>
            <Seg<Direction> label="Direction" value={s.direction} onChange={(d) => set({ direction: d })} disabled={locked}
              options={[{ value: 'buy', label: 'Buy' }, { value: 'sell', label: 'Sell' }]} />
          </div>
          <Field label="Setup type">
            <select className="ds-in" value={s.setupType} onChange={(e) => set({ setupType: e.target.value })}>
              <option value="">Choose</option>
              {SETUP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
        </div>

        <div className="ds-form">
          <Field label="Entry price"><input className="ds-in" inputMode="decimal" value={s.entry} onChange={(e) => set({ entry: e.target.value })} /></Field>
          <Field label="Stop-loss"><input className="ds-in" inputMode="decimal" value={s.stopLoss} onChange={(e) => set({ stopLoss: e.target.value })} /></Field>
          <Field label="Take-profit"><input className="ds-in" inputMode="decimal" value={s.takeProfit} onChange={(e) => set({ takeProfit: e.target.value })} /></Field>
          <Field label="Risk %" hint={'Max ' + settings.maxRisk + '%'}><input className="ds-in" inputMode="decimal" value={s.riskPct} onChange={(e) => set({ riskPct: e.target.value })} /></Field>
          {m.needsConv && (
            <Field label={s.pair.slice(3, 6) + ' to ' + settings.currency + ' rate'} hint={'1 ' + s.pair.slice(3, 6) + ' = ? ' + settings.currency}>
              <input className="ds-in" inputMode="decimal" value={s.convRate} onChange={(e) => set({ convRate: e.target.value })} />
            </Field>
          )}
        </div>
      </fieldset>

      <RrHelper s={s} settings={settings} locked={locked} set={set} />
      <div className="ds-metrics" aria-live="polite">
        <div><span>Risk</span><strong>{m.riskPips !== null ? m.riskPips + ' pips' : '—'}</strong></div>
        <div><span>Reward</span><strong>{m.rewardPips !== null ? m.rewardPips + ' pips' : '—'}</strong></div>
        <div><span>Risk : reward</span><strong>{m.rr !== null ? '1 : ' + m.rr.toFixed(2) : '—'}</strong></div>
        <div><span>Risk amount</span><strong>{money(m.riskAmount, settings.currency)}</strong></div>
        <div className="is-key"><span>Position size</span><strong>{m.lots !== null ? m.lots.toFixed(2) + ' lot' : '—'}</strong></div>
      </div>

      {(v.errors.length > 0 || v.warnings.length > 0 || v.missing.length > 0) && (
        <ul className="ds-issues">
          {v.errors.map((i) => <li key={i.id} className="is-err"><CircleAlert size={16} aria-hidden="true" />{i.text}</li>)}
          {v.warnings.map((i) => <li key={i.id} className="is-warn"><TriangleAlert size={16} aria-hidden="true" />{i.text}</li>)}
          {v.missing.length > 0 && v.errors.length === 0 && <li className="is-info">{v.missing.map((x) => x.text).join(', ')}.</li>}
        </ul>
      )}

      <fieldset className="ds-set" disabled={locked}>
        <div className="ds-stack">
          <span className="ds-label">Market conditions</span>
          <div className="ds-chips">
            {CONDITIONS.map((c) => (
              <button key={c} type="button" className={'ds-chipbtn' + (s.conditions.includes(c) ? ' is-on' : '')} aria-pressed={s.conditions.includes(c)}
                onClick={() => set({ conditions: toggle(s.conditions, c) })}>{c}</button>
            ))}
          </div>
        </div>

        <div className="ds-stack">
          <span className="ds-label">Confirmations</span>
          <div className="ds-items">
            {SETUP_CHECKS.map((c) => (
              <label key={c.id} className={'ds-check ds-box' + (s.checks.includes(c.id) ? ' is-on' : '')}>
                <input type="checkbox" checked={s.checks.includes(c.id)} onChange={() => set({ checks: toggle(s.checks, c.id) })} />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </div>

        <Field label="Trade rationale" wide>
          <textarea className="ds-in ds-ta" rows={4} value={s.rationale} onChange={(e) => set({ rationale: e.target.value })} />
        </Field>
      </fieldset>

      <div className="ds-stack">
        <span className="ds-label">Screenshots and attachments</span>
        <Thumbs items={s.attachments} locked={locked} onChange={(next) => set({ attachments: next })} />
      </div>

      <div className="ds-actions">
        {s.status === 'draft' && (
          <button type="button" className="yk-btn" disabled={v.blockers.length > 0} onClick={() => setSetupStatus(date, s.id, 'completed', 'Marked completed')}>
            <Check size={16} aria-hidden="true" /> Mark completed
          </button>
        )}
        {s.status === 'completed' && (
          <button type="button" className="ds-btn" onClick={() => setSetupStatus(date, s.id, 'draft', 'Back to draft')}><RotateCcw size={16} aria-hidden="true" /> Back to draft</button>
        )}
        <button type="button" className="ds-btn" onClick={() => saveVersion(date, s.id, 'Saved by you')}>Save version</button>
        <button type="button" className="ds-btn" onClick={() => { const id = duplicateSetup(date, s.id); if (id) onPick(id); }}><Copy size={16} aria-hidden="true" /> Duplicate</button>
        <button type="button" className="ds-btn is-danger" onClick={remove}><Trash2 size={16} aria-hidden="true" /> Delete</button>
      </div>
      {s.status === 'draft' && v.blockers.length > 0 && <p className="ds-muted">To mark completed: {v.blockers.map((b) => b.text.replace(/\.$/, '')).join('; ')}.</p>}

      <details className="ds-hist">
        <summary>Version history ({versions.length})</summary>
        {versions.length === 0 ? <p className="ds-muted ds-pad">No saved versions yet.</p> : (
          <ul>
            {versions.map((x) => (
              <li key={x.id}>
                <span><strong>{x.reason}</strong><small>{new Date(x.savedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span>
                <button type="button" className="ds-btn" onClick={() => restoreVersion(x.id)}>Restore</button>
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}
// yk-eof
