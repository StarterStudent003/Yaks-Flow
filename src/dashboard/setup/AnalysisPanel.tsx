import type { Analysis, Bias, Structure } from './types';
import { ANALYSIS_ITEMS } from './config';
import { decimals, fibLevels, num } from './calc';
import { updateAnalysis, updateAnalysisItem } from './store';
import TradingViewWidget from './TradingViewWidget';
import SessionsPanel from './SessionsPanel';
import { Field, Seg } from './ui';

const EVENTS = 'https://s3.tradingview.com/external-embedding/embed-widget-events.js';
const EVENTS_CONFIG = {
  colorTheme: 'light',
  isTransparent: true,
  width: '100%',
  height: '100%',
  locale: 'en',
  importanceFilter: '-1,0,1',
  countryFilter: 'us,eu,gb,jp,au,ca,ch,nz',
};

interface Props { date: string; analysis: Analysis; }

function fmtPrice(n: number, d: number): string { return n.toFixed(d); }

export default function AnalysisPanel({ date, analysis: a }: Props) {
  const hi = num(a.swingHigh);
  const lo = num(a.swingLow);
  const valid = hi !== null && lo !== null && hi > lo;
  const d = Math.max(decimals(a.swingHigh), decimals(a.swingLow), hi !== null && hi > 20 ? 3 : 5);
  const levels = valid ? fibLevels(hi, lo, a.bias === 'bearish') : [];
  const mid = valid ? (hi + lo) / 2 : 0;

  return (
    <div className="ds-an">
      <div className="yk-panel yk-t-purple">
        <div className="yk-panel-head"><h2><i className="yk-dot" aria-hidden="true" />Direction and structure</h2></div>
        <div className="ds-two">
          <div className="ds-stack">
            <span className="ds-label">Bias for the day</span>
            <Seg<Bias> label="Bias" value={a.bias} onChange={(v) => updateAnalysis(date, { bias: v === a.bias ? '' : v })}
              options={[{ value: 'bullish', label: 'Bullish' }, { value: 'neutral', label: 'Neutral' }, { value: 'bearish', label: 'Bearish' }]} />
          </div>
          <div className="ds-stack">
            <span className="ds-label">Market structure</span>
            <Seg<Structure> label="Structure" value={a.structure} onChange={(v) => updateAnalysis(date, { structure: v === a.structure ? '' : v })}
              options={[{ value: 'uptrend', label: 'Uptrend' }, { value: 'range', label: 'Range' }, { value: 'downtrend', label: 'Downtrend' }]} />
          </div>
        </div>
        <div className="ds-two">
          <Field label="Higher-timeframe analysis"><textarea className="ds-in ds-ta" rows={3} value={a.htf} onChange={(e) => updateAnalysis(date, { htf: e.target.value })} /></Field>
          <Field label="Lower-timeframe confirmation"><textarea className="ds-in ds-ta" rows={3} value={a.ltf} onChange={(e) => updateAnalysis(date, { ltf: e.target.value })} /></Field>
        </div>
      </div>

      <div className="yk-panel yk-t-aqua">
        <div className="yk-panel-head"><h2><i className="yk-dot" aria-hidden="true" />Analysis checklist</h2><span className="ds-muted">Tick what you see, note why</span></div>
        <div className="ds-items">
          {ANALYSIS_ITEMS.map((it) => {
            const cur = a.items[it.id] ?? { on: false, note: '' };
            return (
              <div key={it.id} className={'ds-item' + (cur.on ? ' is-on' : '')}>
                <label className="ds-check">
                  <input type="checkbox" checked={cur.on} onChange={(e) => updateAnalysisItem(date, it.id, { on: e.target.checked })} />
                  <span>{it.label}</span>
                </label>
                {cur.on && (
                  <input className="ds-in" type="text" placeholder="Reasoning" aria-label={it.label + ' reasoning'} value={cur.note}
                    onChange={(e) => updateAnalysisItem(date, it.id, { note: e.target.value })} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="yk-panel yk-t-silver">
        <div className="yk-panel-head"><h2><i className="yk-dot" aria-hidden="true" />Range tool</h2><span className="ds-muted">Fibonacci and premium / discount</span></div>
        <div className="ds-two">
          <Field label="Swing high"><input className="ds-in" inputMode="decimal" value={a.swingHigh} onChange={(e) => updateAnalysis(date, { swingHigh: e.target.value })} /></Field>
          <Field label="Swing low"><input className="ds-in" inputMode="decimal" value={a.swingLow} onChange={(e) => updateAnalysis(date, { swingLow: e.target.value })} /></Field>
        </div>
        {valid ? (
          <div className="ds-fib">
            <p className="ds-note">Leg measured {a.bias === 'bearish' ? 'down from the high' : 'up from the low'}. Above {fmtPrice(mid, d)} is premium, below is discount.</p>
            <table className="yk-table"><tbody>
              {levels.map((l) => (
                <tr key={l.label}>
                  <td>{l.label}</td>
                  <td className="r"><strong>{fmtPrice(l.price, d)}</strong></td>
                  <td className="r ds-muted">{l.label === '50%' ? 'Equilibrium' : l.price > mid ? 'Premium' : l.price < mid ? 'Discount' : ''}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
        ) : (
          <p className="ds-muted ds-pad">{a.swingHigh || a.swingLow ? 'The swing high must be above the swing low.' : 'Enter a swing high and low to calculate the levels.'}</p>
        )}
      </div>

      <div className="ds-two ds-two-top">
        <SessionsPanel />
        <div className="yk-panel yk-t-purple ds-news">
          <div className="yk-panel-head"><h2><i className="yk-dot" aria-hidden="true" />News and events</h2></div>
          <Field label="Fundamental notes" wide><textarea className="ds-in ds-ta" rows={3} value={a.news} onChange={(e) => updateAnalysis(date, { news: e.target.value })} /></Field>
        </div>
      </div>

      <div className="yk-panel yk-t-aqua">
        <div className="yk-panel-head"><h2><i className="yk-dot" aria-hidden="true" />Economic calendar</h2><span className="ds-muted">Live</span></div>
        <div className="ds-cal">
          <TradingViewWidget src={EVENTS} config={EVENTS_CONFIG} title="Economic calendar" linkLabel="Economic calendar" linkHref="https://www.tradingview.com/economic-calendar/" />
        </div>
      </div>
    </div>
  );
}
// yk-eof
