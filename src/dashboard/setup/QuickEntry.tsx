import { useMemo, useState } from 'react';
import { ClipboardPaste, Mic, Sparkles, X } from 'lucide-react';
import type { Direction, Settings } from './types';
import { num } from './calc';
import { addSetup, updateSetup } from './store';
import { addPair, usePairs } from './pairs';
import { parseSetup, splitTrades } from './quick';
import type { Parsed } from './quick';
import { listenOnce, voiceSupported } from '../smart/voice/listen';
import { useEffect } from 'react';
import './quick.css';

const TF_KEY = 'yk.qe.tf';
function lastTf(): string { try { return localStorage.getItem(TF_KEY) || 'H1'; } catch { return 'H1'; } }

interface Fix { pair?: string; direction?: Direction }

/** One box. Type it, paste a signal, or say it. The fields fill themselves and you only confirm. */
export default function QuickEntry({ date, settings, onCreated }: { date: string; settings: Settings; onCreated: (id: string) => void }) {
  const [text, setText] = useState<string>('');
  const [fix, setFix] = useState<Record<number, Fix>>({});
  const [msg, setMsg] = useState<string>('');
  const [mic, setMic] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const pairs = usePairs();
  useEffect(() => { void voiceSupported().then(setMic); }, []);

  const minRR = num(settings.minRR) ?? 2;
  const trades = useMemo<Parsed[]>(() => {
    const tf = lastTf();
    return splitTrades(text).map((x) => parseSetup(x, { minRR, lastTf: tf }));
  }, [text, minRR]);

  const view = trades.map((p, i) => {
    const f = fix[i] ?? {};
    const pair = p.pair || f.pair || '';
    const direction = (p.direction || f.direction || '') as Direction | '';
    const missing = p.missing.filter((m) => !(m === 'pair' && pair) && !(m === 'buy or sell' && direction));
    return { p, pair, direction, missing };
  });
  const ready = view.length > 0 && view.every((v) => v.missing.length === 0);

  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); if (t.trim()) { setText((x) => (x ? x + '\n\n' : '') + t); setMsg(''); } else setMsg('Nothing copied yet.'); }
    catch { setMsg('Your phone did not allow reading the clipboard. Press and hold in the box, then paste.'); }
  };
  const speak = async () => {
    setBusy(true); setMsg('Listening...');
    const r = await listenOnce('en-US');
    setBusy(false);
    if (r.ok) { setText((x) => (x ? x + '\n\n' : '') + r.text); setMsg(''); } else setMsg(r.message);
  };
  const create = () => {
    let last = '';
    for (const v of view) {
      addPair(v.pair);
      const id = addSetup(date, v.pair, v.p.timeframe);
      const patch = { direction: v.direction as Direction, entry: v.p.entry, stopLoss: v.p.stopLoss, takeProfit: v.p.takeProfit, setupType: v.p.setupType, rationale: v.p.rationale, ...(v.p.riskPct ? { riskPct: v.p.riskPct } : {}) };
      updateSetup(date, id, patch);
      last = id;
    }
    try { localStorage.setItem(TF_KEY, view[view.length - 1].p.timeframe); } catch { /* ignore */ }
    const n = view.length;
    setText(''); setFix({});
    setMsg(n + (n === 1 ? ' setup was' : ' setups were') + ' created. Check the numbers, then mark it completed.');
    if (last) onCreated(last);
  };

  return (
    <div className="yk-panel yk-t-aqua qe">
      <div className="yk-panel-head">
        <h2><i className="yk-dot" aria-hidden="true" />Quick entry</h2>
        <Sparkles size={18} aria-hidden="true" />
      </div>
      <p className="ds-muted qe-hint">Write or say the trade in one line, for example <b>gold buy 2650 sl 2640 tp 2680 h1</b>. Paste a signal from Telegram or WhatsApp. Leave a blank line between trades. Everything fills itself.</p>
      <textarea className="ds-in ds-ta qe-box" rows={3} value={text} onChange={(e) => { setText(e.target.value); setMsg(''); }} placeholder="XAUUSD sell 2655 sl 2665 tp 2625 m15 risk 1%" aria-label="Write the trade" />
      <div className="qe-row">
        <button type="button" className="ds-btn" onClick={() => void paste()}><ClipboardPaste size={16} aria-hidden="true" /> Paste</button>
        {mic && <button type="button" className="ds-btn" onClick={() => void speak()} disabled={busy}><Mic size={16} aria-hidden="true" /> {busy ? 'Listening' : 'Speak'}</button>}
        {text && <button type="button" className="ds-btn" onClick={() => { setText(''); setFix({}); }}><X size={16} aria-hidden="true" /> Clear</button>}
      </div>
      {msg && <p className="qe-msg" role="status">{msg}</p>}
      {view.map((v, i) => (
        <div key={i} className="qe-card">
          <div className="qe-top">
            <strong>{v.pair ? v.pair.slice(0, 3) + '/' + v.pair.slice(3) : 'Pair?'}</strong>
            <span className={'ds-dir d-' + (v.direction || 'buy')}>{v.direction || '?'}</span>
            <span className="ds-muted">{v.p.timeframe}{v.p.setupType ? ' · ' + v.p.setupType : ''}</span>
          </div>
          <div className="qe-nums">
            <span><small>Entry</small><b>{v.p.entry || '-'}</b></span>
            <span><small>Stop</small><b>{v.p.stopLoss || '-'}</b></span>
            <span><small>Target</small><b>{v.p.takeProfit || '-'}</b></span>
            <span><small>Risk</small><b>{(v.p.riskPct || settings.defaultRisk) + '%'}</b></span>
          </div>
          {!v.p.pair && (
            <select className="ds-in" value={fix[i]?.pair ?? ''} onChange={(e) => setFix({ ...fix, [i]: { ...fix[i], pair: e.target.value } })} aria-label="Choose the pair">
              <option value="">Choose the pair</option>{pairs.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          )}
          {!v.p.direction && (
            <select className="ds-in" value={fix[i]?.direction ?? ''} onChange={(e) => setFix({ ...fix, [i]: { ...fix[i], direction: e.target.value as Direction } })} aria-label="Buy or sell">
              <option value="">Buy or sell?</option><option value="buy">Buy</option><option value="sell">Sell</option>
            </select>
          )}
          {v.missing.length > 0 && <p className="qe-miss">Still needed: {v.missing.join(', ')}.</p>}
          {v.p.auto.length > 0 && <ul className="qe-auto">{v.p.auto.map((a) => <li key={a}>{a}</li>)}</ul>}
        </div>
      ))}
      {view.length > 0 && <button type="button" className="yk-btn qe-go" disabled={!ready} onClick={create}>Create {view.length === 1 ? 'the setup' : view.length + ' setups'}</button>}
    </div>
  );
}
// yk-eof
