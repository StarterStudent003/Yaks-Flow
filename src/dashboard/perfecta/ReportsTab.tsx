import { useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Trash2, FileText } from 'lucide-react';
import { longLabel } from '../setup/dates';
import { Pill, Seg } from '../kit';
import { VERDICT_LABEL } from './engine';
import { deleteReport, usePerfecta } from './store';
import type { Level, Verdict } from './types';

const ICON: Record<Level, typeof CheckCircle2> = { pass: CheckCircle2, warn: AlertTriangle, fail: XCircle };
const TONE = { pass: 'ok', review: 'warn', fail: 'bad' } as const;

export default function ReportsTab() {
  const { reports } = usePerfecta();
  const [filter, setFilter] = useState<'all' | Verdict>('all');
  const [open, setOpen] = useState<string>('');
  const [ask, setAsk] = useState<string>('');
  const shown = filter === 'all' ? reports : reports.filter((r) => r.verdict === filter);
  const avg = reports.length ? Math.round(reports.reduce((a, r) => a + r.score, 0) / reports.length) : 0;

  const exportAll = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(reports, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'yaks-perfecta-reports-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  if (reports.length === 0) {
    return <div className="yk-empty pf-empty"><span><FileText size={26} aria-hidden="true" /><br />No saved reports yet. Validate a setup and save its report.</span></div>;
  }
  return (
    <>
      <div className="pf-metrics">
        <div><small>Reports</small><strong>{reports.length}</strong></div>
        <div><small>Average score</small><strong>{avg}%</strong></div>
        <div><small>Meet your rules</small><strong>{reports.filter((r) => r.verdict === 'pass').length}</strong></div>
        <div><small>Break your rules</small><strong>{reports.filter((r) => r.verdict === 'fail').length}</strong></div>
      </div>
      <div className="yk-bar">
        <Seg label="Filter" value={filter} onChange={setFilter} options={[
          { value: 'all', label: 'All' }, { value: 'pass', label: 'Pass' }, { value: 'review', label: 'Review' }, { value: 'fail', label: 'Fail' }]} />
        <span className="yk-grow" />
        <button type="button" className="yk-ghost" onClick={exportAll}>Export JSON</button>
      </div>
      <ul className="pf-reports">
        {shown.map((r) => (
          <li key={r.id} className="pf-rep">
            <button type="button" className="pf-rep-head" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? '' : r.id)}>
              <span className={'pf-dir is-' + r.direction}>{r.direction === 'buy' ? 'BUY' : 'SELL'}</span>
              <span className="pf-item-txt"><strong>{r.pair} · {r.timeframe}</strong><small>{longLabel(r.date)}{r.propLabel ? ' · ' + r.propLabel : ''}</small></span>
              <Pill tone={TONE[r.verdict]}>{VERDICT_LABEL[r.verdict]} · {r.score}%</Pill>
            </button>
            {open === r.id && (
              <div className="pf-rep-body">
                <ul className="pf-checks">
                  {[...r.checks].sort((a, b) => (a.level === b.level ? 0 : a.level === 'fail' ? -1 : b.level === 'fail' ? 1 : a.level === 'warn' ? -1 : 1)).map((c) => {
                    const Icon = ICON[c.level];
                    return <li key={c.id} className={'is-' + c.level}><Icon size={18} aria-hidden="true" /><span><strong>{c.label}</strong><small>{c.detail}</small></span></li>;
                  })}
                </ul>
                {r.note && <p className="yk-fhint">Note: {r.note}</p>}
                <p className="yk-fhint">Saved {new Date(r.createdAt).toLocaleString()}. The rules at that time are recorded in the results above.</p>
                <div className="yk-actions">
                  {ask === r.id ? (
                    <>
                      <button type="button" className="yk-btn" onClick={() => { deleteReport(r.id); setAsk(''); setOpen(''); }}>Yes, delete report</button>
                      <button type="button" className="yk-ghost" onClick={() => setAsk('')}>Keep</button>
                    </>
                  ) : (
                    <button type="button" className="yk-ghost is-danger" onClick={() => setAsk(r.id)}><Trash2 size={16} aria-hidden="true" /> Delete</button>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
// yk-eof
