import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Plus } from 'lucide-react';
import { usePrefs, useResolvedTheme } from '../prefs';
import type { Setup, Settings, Bias } from './types';
import { TIMEFRAMES } from './config';
import PairPicker from './PairPicker';
import { usePairs } from './pairs';
import { label as pairLabel, tvSymbol } from './instruments';
import { validateSetup } from './calc';
import TradingViewWidget from './TradingViewWidget';
import { Seg } from './ui';
import DrawLayer from './DrawLayer';
import './chartfull.css';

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

function ChartOnlySwitch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="ds-fs" onClick={() => onChange(!on)}>
      <Maximize2 size={16} aria-hidden="true" />
      <span>Chart only</span>
      <i className="ds-sw" aria-hidden="true" />
    </button>
  );
}

export default function ChartWorkspace({ pair, tf, style, onPair, onTf, onStyle, setup, settings, bias, onNewSetup }: Props) {
  const prefs = usePrefs();
  const theme = useResolvedTheme(prefs.theme);
  const pairs = usePairs();
  const [full, setFull] = useState<boolean>(false);
  const fullRef = useRef<boolean>(false);
  const panel = useRef<HTMLDivElement>(null);
  fullRef.current = full;

  const leave = useCallback(() => {
    if (!fullRef.current) return;
    fullRef.current = false;
    setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => { /* ignore */ });
    const st = window.history.state as { ykchart?: number } | null;
    if (st && st.ykchart) { try { window.history.back(); } catch { /* ignore */ } }
  }, []);

  const enter = () => {
    setFull(true);
    try { window.history.pushState({ ...(window.history.state ?? {}), ykchart: 1 }, ''); } catch { /* ignore */ }
    const el = panel.current;
    // Real full screen where the device allows it (Android, tablets, desktop). iPhones use the full-window layout instead.
    if (el && typeof el.requestFullscreen === 'function') void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* layout fallback is already on */ });
  };

  useEffect(() => {
    if (!full) return;
    const root = document.documentElement;
    root.classList.add('yk-chart-full');
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(); };
    const fsc = () => { if (!document.fullscreenElement) leave(); };
    const pop = () => { // the phone's back gesture leaves chart-only mode instead of the page
      if (!fullRef.current) return;
      fullRef.current = false;
      setFull(false);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => { /* ignore */ });
    };
    window.addEventListener('keydown', key);
    window.addEventListener('popstate', pop);
    document.addEventListener('fullscreenchange', fsc);
    return () => {
      root.classList.remove('yk-chart-full');
      window.removeEventListener('keydown', key);
      window.removeEventListener('popstate', pop);
      document.removeEventListener('fullscreenchange', fsc);
    };
  }, [full, leave]);

  const tv = TIMEFRAMES.find((t) => t.label === tf)?.tv ?? '60';
  const config = {
    autosize: true,
    symbol: tvSymbol(pair),
    interval: tv,
    timezone: 'Etc/UTC',
    theme,
    backgroundColor: theme === 'dark' ? '#0D0D13' : '#FFFFFF',
    gridColor: theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(23,23,29,0.06)',
    style,
    locale: 'en',
    allow_symbol_change: false,
    hide_side_toolbar: true,
    hide_top_toolbar: false,
    hide_legend: false,
    enable_publishing: false,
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
        <div className="ds-inline ds-pairbox-wrap">
          <span className="ds-label">Pair</span>
          <PairPicker value={pair} onChange={onPair} />
        </div>
        <div className="ds-inline">
          <span className="ds-label">Timeframe</span>
          <Seg label="Timeframe" value={tf} onChange={onTf} options={TIMEFRAMES.map((t) => ({ value: t.label, label: t.label }))} />
        </div>
        <div className="ds-inline">
          <span className="ds-label">Chart</span>
          <Seg label="Chart type" value={style} onChange={onStyle} options={[{ value: '1', label: 'Candles' }, { value: '2', label: 'Line' }]} />
        </div>
        <div className="ds-inline ds-fsbox">
          <span className="ds-label">View</span>
          <ChartOnlySwitch on={full} onChange={(v) => { if (v) enter(); else leave(); }} />
        </div>
        <button type="button" className="yk-btn ds-push" onClick={onNewSetup}><Plus size={16} aria-hidden="true" /> Setup on {pairLabel(pair)}</button>
      </div>

      <div ref={panel} className={'yk-panel yk-t-purple ds-chart-panel' + (full ? ' is-full' : '')}>
        <div className="ds-fsbar">
          <ChartOnlySwitch on={full} onChange={(v) => { if (v) enter(); else leave(); }} />
          <strong className="ds-fstitle">{pairLabel(pair)}</strong>
          <select className="yk-in ds-fspair" aria-label="Pair in chart-only view" value={pair} onChange={(e) => onPair(e.target.value)}>{(pairs.includes(pair) ? pairs : [pair, ...pairs]).map((c: string) => <option key={c} value={c}>{pairLabel(c)}</option>)}</select>
          <Seg label="Timeframe in chart-only view" value={tf} onChange={onTf} options={TIMEFRAMES.map((t) => ({ value: t.label, label: t.label }))} />
          <span className="ds-fsgrow" />
        </div>
        <div className="ds-chart">
          <TradingViewWidget src={SRC} config={config} title="Chart" linkLabel={pair + ' chart'} linkHref={'https://www.tradingview.com/symbols/' + pair + '/'} />
          <DrawLayer storeKey={pair + '|' + tf} />
        </div>
      </div>

      <div className="yk-panel yk-t-silver ds-levels">
        <div className="yk-panel-head">
          <h2><i className="yk-dot" aria-hidden="true" />{setup ? 'Levels: ' + pairLabel(setup.pair) + ' ' + setup.direction : 'Levels'}</h2>
          <span className="ds-muted">Use the pencil on the chart to draw</span>
        </div>
        <p className="ds-muted ds-hint2">Drawings stay while you keep this page open, for each pair and timeframe. They are drawn on top of the chart, so they do not move when you scroll or zoom the chart. S1 is the 1-second view; some chart data sources only offer it on their own paid plans.</p>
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
