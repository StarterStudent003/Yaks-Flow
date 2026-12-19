import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, ChevronDown, Loader2, ScanSearch, Wand2 } from 'lucide-react';
import { Field, Pill, Seg } from '../kit';
import GoldEngine from '../engine/GoldEngine';
import { supabase } from '../../lib/supabase';
import { TIMEFRAMES } from '../setup/config';
import { lotSize, num, pipValuePerLot } from '../setup/calc';
import { saveImage } from '../setup/images';
import { usePairs } from '../setup/pairs';
import { addSetup, updateSetup, useSetupStore } from '../setup/store';
import { todayKey } from '../setup/dates';
import { checkReading, parseReading, priceText } from './check';
import type { Reading, Verdict } from './check';
import './lastoption.css';

type Phase = 'idle' | 'busy' | 'done' | 'error';

const MESSAGES: Record<string, string> = {
  limit: 'You have used today\'s readings. The limit resets at midnight UTC. Use Validate or the Daily Setup to prepare by hand meanwhile.',
  'not-allowed': 'This needs the administrator account with two-factor done. Sign in again and complete the code.',
  'no-key': 'Last Option is not switched on yet: the free key is missing on the server. See the setup steps below.',
  busy: 'The free reading service is busy right now (it has a per-minute limit). Wait one minute and try again. Nothing was used from your daily limit.',
  'bad-key': 'The server key was refused. Check the key in Supabase secrets.',
  'bad-image': 'The picture was not accepted. Try a clearer screenshot.',
  upstream: 'The reading service did not answer. Nothing was used from your daily limit. Try again in a minute.',
  empty: 'The reading came back empty. Nothing was used from your daily limit. Try again.',
};

/** Shrinks the screenshot so it uploads quickly, and returns it as a JPEG. */
async function prepare(file: File): Promise<{ blob: Blob; b64: string }> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const url = c.toDataURL('image/jpeg', 0.85);
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { blob: new Blob([bytes], { type: 'image/jpeg' }), b64 };
}

export default function LastOptionTab() {
  const nav = useNavigate();
  const pairs = usePairs();
  const { settings } = useSetupStore();
  const [pair, setPair] = useState<string>(pairs[0] ?? 'XAUUSD');
  const [tf, setTf] = useState<string>('H1');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [msg, setMsg] = useState<string>('');
  const [guide, setGuide] = useState<boolean>(false);
  const [read, setRead] = useState<Reading | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [applied, setApplied] = useState<boolean>(false);
  const [mode, setMode] = useState<'engine' | 'shot'>('engine');
  const blobRef = useRef<Blob | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const choose = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { setPhase('error'); setMsg('Please choose a picture (a screenshot of the chart).'); return; }
    if (preview) URL.revokeObjectURL(preview);
    setFile(f); setPreview(URL.createObjectURL(f));
    setPhase('idle'); setMsg(''); setRead(null); setVerdict(null); setApplied(false); blobRef.current = null;
  };

  const run = async () => {
    if (!file) return;
    setPhase('busy'); setMsg(''); setRead(null); setVerdict(null); setApplied(false); setGuide(false);
    let prepared: { blob: Blob; b64: string };
    try { prepared = await prepare(file); } catch { setPhase('error'); setMsg('That picture could not be opened. Try taking the screenshot again.'); return; }
    blobRef.current = prepared.blob;
    const { data, error } = await supabase.functions.invoke('last-option', {
      body: { image: prepared.b64, mediaType: 'image/jpeg', pair, timeframe: tf },
    });
    if (error) {
      let code = '';
      let status = 0;
      try {
        const ctx = (error as { context?: Response }).context;
        if (ctx) { status = ctx.status; const j = (await ctx.json()) as { error?: string }; code = j.error ?? ''; }
      } catch { /* no body */ }
      setPhase('error');
      if (status === 404 || (!status && !code)) {
        setMsg('Last Option is not switched on yet. The server part has to be added once (about 5 minutes).');
        setGuide(true);
      } else setMsg(MESSAGES[code] ?? 'The reading failed. Try again.');
      return;
    }
    const text = (data as { text?: string } | null)?.text ?? '';
    setLeft(typeof (data as { left?: number } | null)?.left === 'number' ? (data as { left: number }).left : null);
    const r = parseReading(text);
    if (!r) { setPhase('error'); setMsg('The reading could not be understood. Try a clearer screenshot.'); return; }
    // The picture decides the pair when it is one of yours, so there is nothing to pick by hand.
    const eff = r.pair !== '' && pairs.includes(r.pair) ? r.pair : pair;
    if (eff !== pair) setPair(eff);
    setRead(r);
    setVerdict(checkReading(r, eff, num(settings.minRR) ?? 2));
    setPhase('done');
  };

  const apply = async () => {
    if (!read || !verdict || verdict.problems.length > 0 || read.entry === null || read.stopLoss === null || read.tp1 === null || !blobRef.current) return;
    const date = todayKey();
    const id = addSetup(date, pair, tf);
    const att = await saveImage(new File([blobRef.current], 'last-option.jpg', { type: 'image/jpeg' }));
    updateSetup(date, id, {
      direction: read.bias === 'sell' ? 'sell' : 'buy',
      entry: priceText(read.entry, pair),
      stopLoss: priceText(read.stopLoss, pair),
      takeProfit: priceText(read.tp1, pair),
      rationale: ('Last Option (read from a screenshot, check before trading). ' + read.rationale).slice(0, 700),
      attachments: [att],
    });
    setApplied(true);
    nav('/dashboard/daily-setup');
  };

  // Lots, using the same rule as the rest of the app. Rounded down so the risk never goes over.
  let lots: string = '';
  if (read && verdict && verdict.problems.length === 0 && read.entry !== null) {
    const bal = num(settings.balance);
    const rp = num(settings.defaultRisk);
    const pv = pipValuePerLot(pair, settings.currency, read.entry, null);
    if (bal && rp && pv && verdict.riskPips > 0) lots = String(lotSize((bal * rp) / 100, verdict.riskPips, pv));
  }
  const ok = phase === 'done' && read !== null && verdict !== null && verdict.problems.length === 0;
  const mism = read && read.pair && read.pair !== pair && read.pair.length === 6;

  const switcher = (
    <Seg<'engine' | 'shot'> label="Method" value={mode} onChange={setMode}
      options={[{ value: 'engine', label: 'Gold engine (free)' }, { value: 'shot', label: 'Read a screenshot' }]} />
  );
  if (mode === 'engine') return <div className="lo-wrap yk-stack">{switcher}<GoldEngine /></div>;
  return (
    <div className="lo-wrap yk-stack">
      {switcher}
      <p className="yk-lead">Woke up late and did no analysis? Take a clean screenshot of the chart, add it here, and get an entry, stop loss and target to review.</p>
      <div className="yk-bar lo-bar">
        <Field label="Pair"><select className="yk-in" value={pair} onChange={(e) => setPair(e.target.value)}>{pairs.map((p) => <option key={p} value={p}>{p}</option>)}</select></Field>
        <Field label="Timeframe"><select className="yk-in" value={tf} onChange={(e) => setTf(e.target.value)}>{TIMEFRAMES.map((t) => <option key={t.label} value={t.label}>{t.label}</option>)}</select></Field>
      </div>

      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
      <button type="button" className="lo-drop" onClick={() => input.current?.click()} aria-label="Choose the chart screenshot">
        {preview ? <img src={preview} alt="Your chart screenshot" /> : <span><Camera size={26} aria-hidden="true" /><strong>Add the chart screenshot</strong><small>Show the price scale on the right side clearly.</small></span>}
      </button>

      <div className="yk-bar">
        <button type="button" className="yk-btn" disabled={!file || phase === 'busy'} onClick={run}>
          {phase === 'busy' ? <><Loader2 size={17} className="lo-spin" aria-hidden="true" /> Reading the chart</> : <><ScanSearch size={17} aria-hidden="true" /> Read the chart</>}
        </button>
        {left !== null && <small className="lo-left">{left} readings left today</small>}
      </div>

      {phase === 'error' && <div className="lo-note is-bad" role="alert">{msg}</div>}
      {guide && (
        <div className="lo-guide">
          <button type="button" className="lo-guide-h" aria-expanded="true"><ChevronDown size={16} aria-hidden="true" /> One-time setup in Supabase</button>
          <ol>
            <li>Supabase Dashboard, then <strong>SQL Editor</strong>: run the file <code>yaks-supabase-v109.sql</code>.</li>
            <li><strong>Edge Functions</strong>, <strong>Deploy a new function</strong>, name it <code>last-option</code>, paste the contents of <code>last-option-function.ts</code> (the newest one), deploy.</li>
            <li>Get a free key at <strong>aistudio.google.com/apikey</strong>. In Supabase, <strong>Edge Functions</strong>, <strong>Secrets</strong>: add <code>GEMINI_API_KEY</code> with that key. The key stays on the server only.</li>
            <li>Come back here and press Read the chart again.</li>
          </ol>
        </div>
      )}

      {phase === 'done' && read && verdict && (
        <div className={'lo-card' + (ok ? '' : ' is-off')}>
          <div className="lo-head">
            <Pill tone={ok ? 'ok' : 'warn'}>{ok ? (read.bias === 'buy' ? 'Buy idea' : 'Sell idea') : 'Not usable'}</Pill>
            <strong>{pair} · {tf}</strong>
          </div>
          {ok && read.entry !== null && read.stopLoss !== null && read.tp1 !== null && (
            <dl className="lo-grid">
              <div><dt>Entry</dt><dd>{priceText(read.entry, pair)}</dd></div>
              <div><dt>Stop loss</dt><dd>{priceText(read.stopLoss, pair)}</dd></div>
              <div><dt>Target 1</dt><dd>{priceText(read.tp1, pair)}</dd></div>
              {read.tp2 !== null && ((read.bias === 'buy' && read.tp2 > read.tp1) || (read.bias === 'sell' && read.tp2 < read.tp1)) && <div><dt>Target 2</dt><dd>{priceText(read.tp2, pair)}</dd></div>}
              <div><dt>Risk</dt><dd>{verdict.riskPips} pips</dd></div>
              <div><dt>Reward to risk</dt><dd>{verdict.rr ?? '-'}</dd></div>
              <div><dt>Lots</dt><dd>{lots || 'Add balance in Settings'}</dd></div>
            </dl>
          )}
          {read.rationale && <p className="lo-why">{read.rationale}</p>}
          {verdict.problems.map((p) => <div key={p} className="lo-note is-bad">{p}</div>)}
          {[...verdict.notes, ...read.warnings].map((p) => <div key={p} className="lo-note">{p}</div>)}
          {mism && <div className="lo-note">The picture looks like {read.pair}, but you chose {pair}. Check you picked the right pair.</div>}
          {ok && (
            <button type="button" className="yk-btn lo-apply" disabled={applied} onClick={apply}>
              {applied ? <><CheckCircle2 size={17} aria-hidden="true" /> Added to Daily Setup</> : <><Wand2 size={17} aria-hidden="true" /> Apply to Daily Setup</>}
            </button>
          )}
          <small className="lo-foot">These prices are estimates read from the picture's price scale. Compare them with your live chart before you trade. Nothing is placed for you.</small>
        </div>
      )}
    </div>
  );
}
// yk-eof
