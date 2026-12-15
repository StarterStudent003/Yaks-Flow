import { Plus } from 'lucide-react';
import type { Setup, Settings, Bias } from './types';
import { PAIRS, TIMEFRAMES } from './config';
import { validateSetup } from './calc';
import TradingViewWidget from './TradingViewWidget';
import { Seg } from './ui';

export type ChartStyle = '1' | '2';

interface Props {
  pair: string;
  tf: string;
  style: ChartStyle;
  onPair: (p: string) => void;
  onTf: (t: string) => void;
  onStyle: (s: ChartStyle) => void;
  setup: Setup | null;
  settings: Settings;
  bias: Bias;
  onNewSetup: () => void;
}

const SRC = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';

function fmt(n: number | null, d: number): string { return n === null ? '—' : n.toFixed(d); }

export default function ChartWorkspace({ pair, tf, style, onPair, onTf, onStyle, setup, settings, bias, onNewSetup }: Props) {
  const tv = TIMEFRAMES.find((t) => t.label === tf)?.tv ?? '60';
  const config = {
    autosize: true,
    symbol: 'FX:' + pair,
    interval: tv,
    timezone: 'Etc/UTC',
    theme: 'light',
    style,
    locale: 'en',
    allow_symbol_change: false,
    hide_volume: true,
    withdateranges: true,
    save_image: true,
    details: false,
    hotlist: false,
    calendar: false,
    support_host: 'https://www.tradingview.com',
  };
  const v = setup ? validateSetup(setup, settings, bias) : null;

  return (
    <div className="ds-chart-wrap">
      <div className="yk-panel yk-t-aqua ds-tools">
        <label className="ds-inline">
          <span className="ds-label">Pair</span>
          <select className="ds-in" value={pair} onChange={(e) => onPair(e.target.value)}>
            {PAIRS.map((p) => <option key={p} value={p}>{p.slice(0, 3) + '/' + p.slice(3)}</option>)}
          </select>
        </label>
        <div className="ds-inline">
          <span className="ds-label">Timeframe</span>
          <Seg label="Timeframe" value={tf} onChange={onTf} options={TIMEFRAMES.map((t) => ({ value: t.label, label: t.label }))} />
        </div>
        <div className="ds-inline">
          <span className="ds-label">Chart</span>
          <Seg label="Chart type" value={style} onChange={onStyle} options={[{ value: '1', label: 'Candles' }, { value: '2', label: 'Line' }]} />
        </div>
        <button type="button" className="yk-btn ds-push" onClick={onNewSetup}><Plus size={16} aria-hidden="true" /> Setup on {pair.slice(0, 3) + '/' + pair.slice(3)}</button>
      </div>

      <div className="yk-panel yk-t-purple ds-chart-panel">
        <div className="ds-chart">
          <TradingViewWidget src={SRC} config={config} title="Chart" linkLabel={pair + ' chart'} linkHref={'https://www.tradingview.com/symbols/' + pair + '/'} />
        </div>
      </div>

      <div className="yk-panel yk-t-silver ds-levels">
        <div className="yk-panel-head">
          <h2><i className="yk-dot" aria-hidden="true" />{setup ? 'Levels: ' + setup.pair.slice(0, 3) + '/' + setup.pair.slice(3) + ' ' + setup.direction : 'Levels'}</h2>
          <span className="ds-muted">Draw on the chart with its left toolbar</span>
        </div>
        {setup && v ? (
          <div className="ds-lv">
            <div><span>Entry</span><strong>{setup.entry || '—'}</strong></div>
            <div><span>Stop-loss</span><strong>{setup.stopLoss || '—'}</strong><small>{v.metrics.riskPips !== null ? v.metrics.riskPips + ' pips' : ''}</small></div>
            <div><span>Take-profit</span><strong>{setup.takeProfit || '—'}</strong><small>{v.metrics.rewardPips !== null ? v.metrics.rewardPips + ' pips' : ''}</small></div>
            <div><span>Risk : reward</span><strong>{v.metrics.rr !== null ? '1 : ' + fmt(v.metrics.rr, 2) : '—'}</strong></div>
            <div><span>Size</span><strong>{v.metrics.lots !== null ? fmt(v.metrics.lots, 2) + ' lot' : '—'}</strong></div>
          </div>
        ) : (
          <p className="ds-muted ds-pad">Select or create a setup to see its levels here.</p>
        )}
      </div>
    </div>
  );
}
// yk-eof
