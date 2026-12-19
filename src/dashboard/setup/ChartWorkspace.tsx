import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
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
import ChartSettings from './ChartSettings';
import { isDark, useChartPrefs } from './chartprefs';
import './chartfull.css';

export type ChartStyle = string;
const STYLES: { v: string; l: string }[] = [
  { v: '1', l: 'Candles' }, { v: '9', l: 'Hollow candles' }, { v: '0', l: 'Bars' }, { v: '8', l: 'Heikin Ashi' },
  { v: '2', l: 'Line' }, { v: '3', l: 'Area' }, { v: '10', l: 'Baseline' },
];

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

  // ykvoice: opens the chart at once when asked by voice or by a link (?chart=1, optional &pair=XAUUSD)
  const loc = useLocation();
  useEffect(() => {
    const q = new URLSearchParams(loc.search);
    if (q.get("chart") !== "1") return;
    const p = (q.get("pair") ?? "").toUpperCase();
    if (/^[A-Z]{6}$/.test(p)) onPair(p);
    setFull(true);
    try { window.history.pushState({ ...(window.history.state ?? {}), ykchart: 1 }, ""); } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.search]);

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
  const cp = useChartPrefs();
  const dark = cp.bg === 'auto' ? theme === 'dark' : isDark(cp.bg);
  const bgColor = cp.bg === 'auto' ? (theme === 'dark' ? '#0D0D13' : '#FFFFFF') : cp.bg;
  const gridA = cp.grid === 'off' ? 0 : cp.grid === 'strong' ? 0.18 : cp.grid === 'soft' ? 0.04 : 0.07;
  const studies = [cp.rsi ? 'STD;RSI' : '', cp.macd ? 'STD;MACD' : '', cp.bands ? 'STD;Bollinger_Bands' : ''].filter((x) => x !== '');
  const config: Record<string, unknown> = {
    autosize: true,
    symbol: tvSymbol(pair),
    interval: tv,
    timezone: cp.tz,
    theme: dark ? 'dark' : 'light',
    backgroundColor: bgColor,
    gridColor: gridA === 0 ? 'rgba(0,0,0,0)' : dark ? 'rgba(255,255,255,' + gridA + ')' : 'rgba(23,23,29,' + gridA + ')',
    style,
    locale: 'en',
    allow_symbol_change: cp.own,
    hide_side_toolbar: false,
    hide_top_toolbar: false,
    hide_legend: false,
    enable_publishing: false,
    hide_volume: !cp.volume,
    withdateranges: true,
    save_image: true,
    details: cp.details,
    hotlist: cp.hotlist,
    calendar: cp.calendar,
    studies,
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
          <select className="yk-in ds-stylesel" aria-label="Chart type" value={style} onChange={(e) => onStyle(e.target.value)}>{STYLES.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select>
        </div>
        <div className="ds-inline ds-fsbox">
          <span className="ds-label">View</span>
          <ChartOnlySwitch on={full} onChange={(v) => { if (v) enter(); else leave(); }} />
        </div>
        <div className="ds-inline"><span className="ds-label">Settings</span><ChartSettings /></div>
        <button type="button" className="yk-btn ds-push" onClick={onNewSetup}><Plus size={16} aria-hidden="true" /> Setup on {pairLabel(pair)}</button>
      </div>

      <div ref={panel} className={'yk-panel yk-t-purple ds-chart-panel' + (full ? ' is-full' : '')}>
        <div className="ds-fsbar">
          <ChartOnlySwitch on={full} onChange={(v) => { if (v) enter(); else leave(); }} />
          <strong className="ds-fstitle">{pairLabel(pair)}</strong>
          <select className="yk-in ds-fspair" aria-label="Pair in chart-only view" value={pair} onChange={(e) => onPair(e.target.value)}>{(pairs.includes(pair) ? pairs : [pair, ...pairs]).map((c: string) => <option key={c} value={c}>{pairLabel(c)}</option>)}</select>
          <Seg label="Timeframe in chart-only view" value={tf} onChange={onTf} options={TIMEFRAMES.map((t) => ({ value: t.label, label: t.label }))} />
          <span className="ds-fsgrow" />
          <ChartSettings />
        </div>
        <div className="ds-chart">
          <TradingViewWidget src={SRC} config={config} title="Chart" linkLabel={pair + ' chart'} linkHref={'https://www.tradingview.com/symbols/' + pair + '/'} />
        </div>
      </div>

      <div className="yk-panel yk-t-silver ds-levels">
        <div className="yk-panel-head">
          <h2><i className="yk-dot" aria-hidden="true" />{setup ? 'Levels: ' + pairLabel(setup.pair) + ' ' + setup.direction : 'Levels'}</h2>
          <span className="ds-muted">Use the pencil on the chart to draw</span>
        </div>
        <p className="ds-muted ds-hint2">All of the chart's own drawing tools are on its left side: lines, rays, channels, Fibonacci, shapes, text and more. Anything you do inside the chart keeps your drawings. The pair and timeframe buttons here reload the chart, so use the chart's own time menu to keep drawings. S1 is the 1-second view; some chart data sources only offer it on their own paid plans.</p>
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
