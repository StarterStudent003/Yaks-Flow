import { MASK, masked } from '../smart/privacy/mask';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react';
import { useSetupStore } from '../setup/store';
import { todayKey, longLabel } from '../setup/dates';
import Thumbs from '../setup/Thumbs';
import { Field, Pill, Switch } from '../kit';
import { evaluate, MANUAL_ITEMS, VERDICT_LABEL } from './engine';
import { toLimits } from './prop';
import { saveReport, usePerfecta } from './store';
import type { Level } from './types';

const ICON: Record<Level, typeof CheckCircle2> = { pass: CheckCircle2, warn: AlertTriangle, fail: XCircle };
const ORDER: Record<Level, number> = { fail: 0, warn: 1, pass: 2 };
const TONE = { pass: 'ok', review: 'warn', fail: 'bad' } as const;

export default function ValidateTab() {
  const setup = useSetupStore();
  const pf = usePerfecta();
  const records = useMemo(() => [...setup.confirmed].sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt)), [setup.confirmed]);
  const [sel, setSel] = useState<string>('');
  const [propId, setPropId] = useState<string>('');
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState<string>('');
  const [saved, setSaved] = useState<boolean>(false);

  useEffect(() => {
    if (!sel || !records.some((r) => r.id === sel)) setSel(records[0]?.id ?? '');
  }, [records, sel]);

  const rec = records.find((r) => r.id === sel);
  const existing = pf.reports.find((r) => r.recordId === sel);
  useEffect(() => {
    setManual(existing?.manual ?? {});
    setPropId(existing?.propId ?? '');
    setNote(existing?.note ?? '');
    setSaved(false);
    // reload the saved choices only when a different setup is selected
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);

  const prop = pf.props.find((p) => p.id === propId) ?? null;
  const ev = useMemo(() => {
    if (!rec) return null;
    return evaluate({
      record: rec, analysis: setup.days[rec.date]?.analysis, settings: setup.settings, rules: pf.rules,
      daySetups: setup.days[rec.date]?.setups ?? [], prop: prop ? toLimits(prop, todayKey()) : null, manual,
    });
  }, [rec, setup.days, setup.settings, pf.rules, prop, manual]);

  if (records.length === 0) {
    return (
      <div className="yk-empty pf-empty"><span>
        <ClipboardCheck size={26} aria-hidden="true" /><br />No confirmed setups yet.<br />
        <Link to="/dashboard/daily-setup" className="yk-more">Open the Daily Setup Center</Link>
      </span></div>
    );
  }
  if (!rec || !ev) return null;

  const save = () => {
    saveReport({
      recordId: rec.id, setupId: rec.setupId, date: rec.date, pair: rec.setup.pair, direction: rec.setup.direction, timeframe: rec.setup.timeframe,
      score: ev.score, verdict: ev.verdict, checks: ev.checks, rr: ev.rr, riskPips: ev.riskPips, riskAmount: ev.riskAmount, lots: ev.lots,
      propLabel: prop ? toLimits(prop, todayKey()).label : '', manual, propId, note: note.startsWith('Auto-checked') ? '' : note,
    });
    setSaved(true);
  };
  const sorted = [...ev.checks].sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  const money = (n: number | null): string => (n === null ? '—' : masked() ? MASK : n.toFixed(2));

  return (
    <div className="pf-split">
      <ul className="pf-list" aria-label="Confirmed setups">
        {records.map((r) => {
          const done = pf.reports.find((x) => x.recordId === r.id);
          return (
            <li key={r.id}>
              <button type="button" className={'pf-item' + (r.id === sel ? ' is-on' : '')} onClick={() => setSel(r.id)} aria-pressed={r.id === sel}>
                <span className={'pf-dir is-' + r.setup.direction}>{r.setup.direction === 'buy' ? 'BUY' : 'SELL'}</span>
                <span className="pf-item-txt"><strong>{r.setup.pair}</strong><small>{longLabel(r.date)} · {r.setup.timeframe}</small></span>
                {done ? <Pill tone={TONE[done.verdict]}>{done.score}%</Pill> : <Pill tone="info">New</Pill>}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="pf-detail">
        <div className="pf-verdict">
          <div className={'pf-score is-' + ev.verdict} style={{ ['--pct' as string]: ev.score + '%' }}><b>{ev.score}</b><small>%</small></div>
          <div className="pf-verdict-txt">
            <Pill tone={TONE[ev.verdict]}>{VERDICT_LABEL[ev.verdict]}</Pill>
            <h2>{rec.setup.pair} {rec.setup.direction === 'buy' ? 'buy' : 'sell'} · {rec.setup.timeframe}</h2>
            <p className="yk-fhint">Checked against your own rules. This does not predict the market.</p>
          </div>
        </div>

        <div className="pf-metrics">
          <div><small>Reward : risk</small><strong>{ev.rr === null ? '—' : ev.rr.toFixed(2)}</strong></div>
          <div><small>Stop (pips)</small><strong>{ev.riskPips ?? '—'}</strong></div>
          <div><small>Risk ({prop ? prop.currency : setup.settings.currency})</small><strong>{money(ev.riskAmount)}</strong></div>
          <div><small>Lots</small><strong>{ev.lots === null ? '—' : ev.lots.toFixed(2)}</strong></div>
        </div>

        <ul className="pf-checks">
          {sorted.map((c) => {
            const Icon = ICON[c.level];
            return (
              <li key={c.id} className={'is-' + c.level}>
                <Icon size={18} aria-hidden="true" />
                <span><strong>{c.label}</strong><small>{c.detail}</small></span>
              </li>
            );
          })}
        </ul>

        <section className="pf-block" aria-label="Screenshots">
          <h3>Screenshots</h3>
          {rec.setup.attachments.length === 0 ? <p className="yk-fhint">No screenshot attached to this setup.</p>
            : <Thumbs items={rec.setup.attachments} onChange={() => { /* read only */ }} locked />}
          {existing && existing.note.startsWith('Auto-checked') && <p className="yk-fhint">Checked for you automatically. Tick the items, then press Update report to finish.</p>}
          <button type="button" className="yk-btn" onClick={() => { setManual(Object.fromEntries(MANUAL_ITEMS.map((m) => [m.id, true]))); setSaved(false); }}>Tick all three (I checked them)</button>
          {MANUAL_ITEMS.map((m) => (
            <Switch key={m.id} label={m.label} checked={!!manual[m.id]} onChange={(v) => { setManual({ ...manual, [m.id]: v }); setSaved(false); }} />
          ))}
        </section>

        <div className="yk-grid2">
          <Field label="Prop firm account" hint={pf.props.length === 0 ? 'Add one under Prop firms to check its loss limits.' : 'Risk is sized from this account balance.'}>
            <select className="yk-in" value={propId} onChange={(e) => { setPropId(e.target.value); setSaved(false); }}>
              <option value="">None</option>
              {pf.props.map((p) => <option key={p.id} value={p.id}>{p.firm} {p.label}</option>)}
            </select>
          </Field>
          <Field label="Note"><input className="yk-in" value={note} maxLength={200} onChange={(e) => { setNote(e.target.value); setSaved(false); }} /></Field>
        </div>

        <div className="yk-actions">
          <button type="button" className="yk-btn" onClick={save}>{existing ? 'Update report' : 'Save report'}</button>
          {saved && <span className="yk-okmsg" role="status">Saved to Reports.</span>}
        </div>
      </div>
    </div>
  );
}
// yk-eof
