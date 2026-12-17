import { useMemo, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import Shell, { Metric } from '../shell';
import { Field } from '../kit';
import { csvCell } from '../finance/calc';
import { LineChart } from '../finance/charts';
import { useFinance } from '../finance/store';
import { VERDICT_LABEL } from '../perfecta/engine';
import { usePerfecta } from '../perfecta/store';
import { label as pairLabel } from '../setup/instruments';
import { closedAtKey, csvTrades, currenciesOf, fmtSigned, groupBy, isClosed, mainCurrency, monthKey, sessionKey, stats, weekdayKey } from '../journal/calc';
import type { Stats } from '../journal/calc';
import { useJournal } from '../journal/store';
import type { Trade } from '../journal/types';

const TABS = [{ id: 'all', label: 'Performance', icon: BarChart3 }] as const;
const pct = (n: number | null): string => (n === null ? '—' : Math.round(n * 100) + '%');
const tone = (n: number): 'pos' | 'neg' | '' => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');

function Breakdown({ title, rows, cur, label }: { title: string; rows: { key: string; s: Stats }[]; cur: string; label?: (k: string) => string }) {
  if (rows.length === 0) return null;
  return (
    <section>
      <h3 className="fin-h">{title}</h3>
      <div className="yk-tablewrap"><table className="yk-table sx-table">
        <thead><tr><th>{title.replace('By ', '')}</th><th className="r">Trades</th><th className="r">Win rate</th><th className="r">Net</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.key}><td>{label ? label(r.key) : r.key}</td><td className="r">{r.s.count}</td><td className="r">{pct(r.s.winRate)}</td>
            <td className={'r ' + (r.s.net > 0 ? 'sx-pos' : r.s.net < 0 ? 'sx-neg' : '')}>{fmtSigned(r.s.net, cur)}</td></tr>))}</tbody>
      </table></div>
    </section>
  );
}

export default function ReportsPage() {
  const { trades } = useJournal();
  const fin = useFinance();
  const perf = usePerfecta();
  const closedAll = trades.filter(isClosed);
  const curs = currenciesOf(closedAll);
  const [curSel, setCurSel] = useState<string>('');
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const cur = curSel && curs.includes(curSel) ? curSel : mainCurrency(closedAll) || (fin.accounts.find((a) => a.kind === 'trading')?.currency ?? 'USD');
  const rows: Trade[] = useMemo(() => closedAll.filter((t) => t.currency === cur && (!from || closedAtKey(t) >= from) && (!to || closedAtKey(t) <= to)), [closedAll, cur, from, to]);
  const s = useMemo(() => stats(rows), [rows]);
  const months = useMemo(() => groupBy(rows, monthKey).sort((a, b) => a.key.localeCompare(b.key)).slice(-12), [rows]);
  const maxAbs = Math.max(1, ...months.map((m) => Math.abs(m.s.net)));
  const verdicts = useMemo(() => {
    const m = new Map<string, Trade[]>();
    rows.forEach((t) => {
      if (!t.recordId) return;
      const rep = perf.reports.find((r) => r.recordId === t.recordId);
      if (!rep) return;
      const k = VERDICT_LABEL[rep.verdict];
      m.set(k, [...(m.get(k) ?? []), t]);
    });
    return Array.from(m.entries()).map(([key, v]) => ({ key, s: stats(v) }));
  }, [rows, perf.reports]);
  const download = () => {
    const url = URL.createObjectURL(new Blob([csvTrades(rows, csvCell)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'performance-' + cur + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <Shell title="Reports & Performance" lead="Statistics from your saved trades only." tabs={TABS} tab="all" onTab={() => undefined} tone="aqua">
      {closedAll.length === 0 ? (
        <div className="yk-empty pf-empty"><span>No closed trades yet. Close trades in the Trade Journal and every statistic on this page is worked out from them.</span></div>
      ) : (
        <>
          <div className="sx-bar">
            {curs.length > 1 && <Field label="Currency"><select className="yk-in" value={cur} onChange={(e) => setCurSel(e.target.value)}>{curs.map((c) => <option key={c}>{c}</option>)}</select></Field>}
            <Field label="From"><input className="yk-in" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
            <Field label="To"><input className="yk-in" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
            <button type="button" className="yk-ghost" onClick={download} disabled={rows.length === 0}><Download size={16} aria-hidden="true" /> CSV</button>
          </div>
          {curs.length > 1 && <p className="yk-fhint">Each currency is reported on its own. Showing {cur}.</p>}
          {rows.length === 0 ? <div className="yk-empty pf-empty"><span>No closed trades in this range.</span></div> : (
            <>
              <div className="pf-metrics">
                <Metric label="Net result" value={fmtSigned(s.net, cur)} tone={tone(s.net)} />
                <Metric label="Trades" value={String(s.count)} />
                <Metric label="Win rate" value={pct(s.winRate)} />
                <Metric label="Profit factor" value={s.profitFactor === null ? (s.grossProfit > 0 ? 'No losses' : '—') : s.profitFactor.toFixed(2)} />
                <Metric label="Average win" value={s.avgWin === null ? '—' : fmtSigned(s.avgWin, cur)} tone="pos" />
                <Metric label="Average loss" value={s.avgLoss === null ? '—' : fmtSigned(s.avgLoss, cur)} tone="neg" />
                <Metric label="Per trade (expectancy)" value={s.expectancy === null ? '—' : fmtSigned(s.expectancy, cur)} tone={tone(s.expectancy ?? 0)} />
                <Metric label="Average R" value={s.avgR === null ? 'Risk not recorded' : (s.avgR > 0 ? '+' : '') + s.avgR + ' R'} tone={tone(s.avgR ?? 0)} />
                <Metric label="Best trade" value={s.best === null ? '—' : fmtSigned(s.best, cur)} tone="pos" />
                <Metric label="Worst trade" value={s.worst === null ? '—' : fmtSigned(s.worst, cur)} tone="neg" />
                <Metric label="Biggest drop" value={s.maxDrawdown > 0 ? fmtSigned(-s.maxDrawdown, cur) : 'None'} tone={s.maxDrawdown > 0 ? 'neg' : ''} />
                <Metric label="Longest streaks" value={s.maxWinStreak + ' wins · ' + s.maxLossStreak + ' losses'} />
              </div>
              <section>
                <h3 className="fin-h">Equity curve</h3>
                <LineChart label={'Cumulative result in ' + cur} points={s.series.map((p) => ({ date: p.date, value: p.value }))} />
                <p className="yk-fhint">Running total of closed trades, from {s.series[0]?.date} to {s.series[s.series.length - 1]?.date}.</p>
              </section>
              {months.length > 0 && (
                <section>
                  <h3 className="fin-h">Monthly result</h3>
                  <div className="sx-bars" role="img" aria-label="Monthly result bars">
                    {months.map((m) => (
                      <div key={m.key} title={m.key + ': ' + fmtSigned(m.s.net, cur)}>
                        <i className={m.s.net >= 0 ? 'p' : 'n'} style={{ height: Math.max(2, Math.round((Math.abs(m.s.net) / maxAbs) * 100)) + '%' }} />
                        <small>{m.key.slice(5)}</small>
                      </div>))}
                  </div>
                  <div className="yk-tablewrap"><table className="yk-table sx-table">
                    <thead><tr><th>Month</th><th className="r">Trades</th><th className="r">Win rate</th><th className="r">Net</th></tr></thead>
                    <tbody>{[...months].reverse().map((m) => <tr key={m.key}><td>{m.key}</td><td className="r">{m.s.count}</td><td className="r">{pct(m.s.winRate)}</td><td className={'r ' + (m.s.net >= 0 ? 'sx-pos' : 'sx-neg')}>{fmtSigned(m.s.net, cur)}</td></tr>)}</tbody>
                  </table></div>
                </section>
              )}
              <Breakdown title="By pair" rows={groupBy(rows, (t) => t.pair)} cur={cur} label={pairLabel} />
              <Breakdown title="By strategy" rows={groupBy(rows, (t) => t.strategy || 'No strategy')} cur={cur} />
              <Breakdown title="By session" rows={groupBy(rows, sessionKey)} cur={cur} />
              <Breakdown title="By weekday" rows={groupBy(rows, weekdayKey)} cur={cur} />
              <Breakdown title="By Perfecta verdict" rows={verdicts} cur={cur} />
              {verdicts.length === 0 && <p className="yk-fhint">Trades linked to a confirmed setup that Analysis Perfecta reviewed also show here, so you can see whether rule-passing setups perform better.</p>}
            </>
          )}
        </>
      )}
    </Shell>
  );
}
// yk-eof
