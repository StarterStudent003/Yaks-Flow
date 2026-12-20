import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Check, FileText, Image as ImageIcon, Plus, Send, Share2, Star, Trash2, Download, X, Maximize2, Minimize2 } from 'lucide-react';
import { Seg } from '../kit';
import { openSite } from '../apps/native';
import { signal } from '../notify';
import { useNewsCache, refreshNews } from '../news/feed';
import { IMPACT_LABEL, currenciesOfPairs, fmtCountdown } from '../news/classify';
import { saveImage } from '../setup/images';
import { TIMEFRAMES } from '../setup/config';
import { todayKey } from '../setup/dates';
import { spec, tvSymbol, label as pairLabel } from '../setup/instruments';
import { usePairs } from '../setup/pairs';
import { addSetup, updateSetup, useSetupStore } from '../setup/store';
import TradingViewWidget from '../setup/TradingViewWidget';
import Markup, { renderPng } from './Markup';
import PairAvatar from './PairAvatar';
import { SignedImg, ago, fmtSize, useSigned } from './Parts';
import { renderCard } from './card';
import { ALLOWED, MAX_BYTES, downloadBlob, getOne, listFiles, removeAnalysis, removeFile, saveAnalysis, uploadFile } from './store';
import { ACCENTS, ACCENT_HEX, BIASES, DEFAULT_CHECKS, KIND_LABEL, STATUSES, metrics } from './types';
import type { AFile, Analysis, Bias, Level, LevelKind, Shape } from './types';

const GoldEngine = lazy(() => import('../engine/GoldEngine'));
type TabId = 'chart' | 'markup' | 'plan' | 'news' | 'files' | 'card' | 'engine';
type Patch = Partial<Pick<Analysis, 'title' | 'pair' | 'timeframe' | 'bias' | 'status' | 'accent' | 'starred' | 'levels' | 'checklist' | 'notes' | 'markup' | 'cover_file'>>;
interface Ctx { a: Analysis; up: (p: Patch) => void; files: AFile[]; refresh: () => Promise<void> }
const uid = (): string => Math.random().toString(36).slice(2, 9);

function ChartTab({ a, up }: Ctx) {
  const pairs = usePairs();
  const [full, setFull] = useState<boolean>(false);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [full]);
  const dark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-yk-theme') === 'dark';
  const tv = TIMEFRAMES.find((t) => t.label === a.timeframe)?.tv ?? '60';
  const config = useMemo(() => ({ autosize: true, symbol: tvSymbol(a.pair), interval: tv, timezone: 'Africa/Lagos', theme: dark ? 'dark' : 'light', style: '1', locale: 'en', allow_symbol_change: false, hide_side_toolbar: false, hide_top_toolbar: false, enable_publishing: false, withdateranges: true, save_image: true, support_host: 'https://www.tradingview.com' }), [a.pair, tv, dark]);
  return (
    <div className="ac-tab">
      <div className="ac-bar">
        <label className="ac-lab">Pair<select className="yk-in" value={a.pair} onChange={(e) => up({ pair: e.target.value })}>{(pairs.includes(a.pair) ? pairs : [a.pair, ...pairs]).map((p) => <option key={p} value={p}>{pairLabel(p)}</option>)}</select></label>
        <button type="button" className="yk-ghost" onClick={() => setFull(true)}><Maximize2 size={16} aria-hidden="true" /> Full screen</button>
        <div className="ac-lab">Timeframe<Seg label="Timeframe" value={a.timeframe} onChange={(v) => up({ timeframe: v })} options={TIMEFRAMES.filter((t) => ['M5', 'M15', 'M30', 'H1', 'H4', 'D1'].includes(t.label)).map((t) => ({ value: t.label, label: t.label }))} /></div>
      </div>
      <div className={'ac-chartbox' + (full ? ' is-full' : '')}>
        <div className="ac-fsbar"><strong>{pairLabel(a.pair)} · {a.timeframe}</strong><button type="button" className="yk-ghost" onClick={() => setFull(false)}><Minimize2 size={16} aria-hidden="true" /> Close full screen</button></div>
        <div className="ac-chart"><TradingViewWidget src="https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js" config={config} title="Chart" linkLabel={a.pair + ' chart'} linkHref={'https://www.tradingview.com/symbols/' + a.pair + '/'} /></div>
      </div>
      <p className="ac-muted">The chart's own tools are on its left side: lines, rays, channels, Fibonacci, shapes and text. To keep a picture, take a screenshot of the chart and add it in the <b>Markup</b> tab, where you can draw on it and save it with this analysis.</p>
    </div>
  );
}

function MarkupTab({ a, up, files, refresh }: Ctx) {
  const shots = files.filter((f) => f.kind === 'screenshot');
  const base = files.find((f) => f.id === a.markup.base) ?? null;
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState<string>('');
  const pick = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    let dead = false; setBlob(null);
    if (base) void downloadBlob(base.storage_path).then((b) => { if (!dead) setBlob(b); });
    return () => { dead = true; };
  }, [base?.storage_path]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = useCallback(async (fl: File[]) => {
    const imgs = fl.filter((f) => f.type.startsWith('image/')).slice(0, 6);
    if (imgs.length === 0) { signal('warning', 'Choose a picture.', '', 'red'); return; }
    setBusy('Adding…');
    let first: AFile | null = null;
    for (const f of imgs) {
      const t = ALLOWED.includes(f.type) ? f.type : 'image/png';
      const r = await uploadFile(a.id, f.slice(0, f.size, t), f.name || 'screenshot.png', 'screenshot');
      if (r.error) { signal('warning', r.error, '', 'red'); continue; }
      first = first ?? r.file;
    }
    await refresh(); setBusy('');
    if (first) up({ markup: { base: first.id, out: '', shapes: [] }, ...(a.cover_file === null ? { cover_file: first.id } : {}) });
  }, [a.id, a.cover_file, refresh, up]);
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => { const items = [...(e.clipboardData?.files ?? [])]; if (items.length > 0) { e.preventDefault(); void add(items); } };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [add]);

  const saveOut = async () => {
    if (!blob) return;
    setBusy('Saving the picture…');
    const png = await renderPng(blob, a.markup.shapes);
    if (!png) { setBusy(''); signal('warning', 'Could not make the picture.', '', 'red'); return; }
    const r = await uploadFile(a.id, png, 'markup.png', 'markup');
    if (r.error || !r.file) { setBusy(''); signal('warning', r.error || 'Not saved.', '', 'red'); return; }
    const old = files.find((f) => f.id === a.markup.out);
    if (old) await removeFile(old);
    up({ markup: { ...a.markup, out: r.file.id }, cover_file: r.file.id });
    await refresh(); setBusy('');
    signal('tick', 'Marked-up picture saved. It is now the cover.', '', 'silver');
  };
  return (
    <div className="ac-tab">
      <div className="ac-bar">
        <button type="button" className="yk-btn" onClick={() => pick.current?.click()} disabled={busy !== ''}><Camera size={17} aria-hidden="true" /> Add screenshot</button>
        <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ''; }} />
        {base && blob && <button type="button" className="yk-ghost" disabled={busy !== ''} onClick={() => void saveOut()}><Check size={17} aria-hidden="true" /> Save marked-up picture</button>}
        {busy !== '' && <span className="ac-muted" role="status">{busy}</span>}
      </div>
      {shots.length > 0 && (
        <div className="ac-strip" role="listbox" aria-label="Screenshots">
          {shots.map((f) => <button key={f.id} type="button" role="option" aria-selected={f.id === a.markup.base} className={f.id === a.markup.base ? 'is-on' : ''} onClick={() => up({ markup: { base: f.id, out: '', shapes: f.id === a.markup.base ? a.markup.shapes : [] } })}><SignedImg path={f.storage_path} alt={f.file_name} /></button>)}
        </div>
      )}
      {!base && <div className="ac-empty"><h3>Draw on a chart picture</h3><p>Take a screenshot of your chart, then add it here. You can also paste a picture. Then use arrows, lines, boxes, pen and text to mark your zones.</p></div>}
      {base && blob && <Markup src={blob} shapes={a.markup.shapes} onChange={(s: Shape[]) => up({ markup: { ...a.markup, shapes: s } })} />}
      {base && !blob && <p className="ac-muted">Loading the picture…</p>}
    </div>
  );
}

function PlanTab({ a, up, files }: Ctx) {
  const nav = useNavigate();
  const { settings } = useSetupStore();
  const m = metrics(a.levels, spec(a.pair).pip);
  const minRR = Number(String(settings.minRR).replace(',', '.')) || 2;
  const setLv = (id: string, p: Partial<Level>) => up({ levels: a.levels.map((l) => (l.id === id ? { ...l, ...p } : l)) });
  const addLv = (k: LevelKind) => { if (a.levels.length < 40) up({ levels: [...a.levels, { id: uid(), k, p: '', note: '' }] }); };
  const done = a.checklist.filter((c) => c.d).length;
  const [chk, setChk] = useState<string>('');
  const apply = async () => {
    if (!m.dir || m.rr === null) return;
    const get = (k: LevelKind) => a.levels.find((l) => l.k === k)?.p ?? '';
    const date = todayKey();
    const id = addSetup(date, a.pair, a.timeframe);
    const out = files.find((f) => f.id === a.markup.out);
    const att = out ? await downloadBlob(out.storage_path).then((b) => (b ? saveImage(new File([b], 'analysis.png', { type: b.type })) : null)) : null;
    updateSetup(date, id, { direction: m.dir, entry: get('entry'), stopLoss: get('sl'), takeProfit: get('tp'), rationale: ('From Analysis Center: ' + a.title + '. ' + a.notes).slice(0, 700), ...(att ? { attachments: [att] } : {}) });
    up({ status: 'ready' });
    nav('/dashboard/daily-setup');
  };
  return (
    <div className="ac-tab">
      <section className="ac-box"><h3>Bias</h3>
        <Seg<Bias> label="Bias" value={a.bias} onChange={(v) => up({ bias: v })} options={BIASES.map((b) => ({ value: b, label: b[0].toUpperCase() + b.slice(1) }))} />
      </section>
      <section className="ac-box"><h3>Levels</h3>
        <ul className="ac-levels">{a.levels.map((l) => (
          <li key={l.id}>
            <select className="yk-in" aria-label="Kind" value={l.k} onChange={(e) => setLv(l.id, { k: e.target.value as LevelKind })}>{(Object.keys(KIND_LABEL) as LevelKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
            <input className="yk-in" inputMode="decimal" aria-label="Price" placeholder="Price" value={l.p} maxLength={14} onChange={(e) => setLv(l.id, { p: e.target.value.replace(/[^0-9.,]/g, '') })} />
            <input className="yk-in ac-note" aria-label="Note" placeholder="Note" value={l.note} maxLength={120} onChange={(e) => setLv(l.id, { note: e.target.value })} />
            <button type="button" className="ac-x" aria-label="Remove level" onClick={() => up({ levels: a.levels.filter((x) => x.id !== l.id) })}><X size={16} aria-hidden="true" /></button>
          </li>))}</ul>
        <div className="ac-addrow">{(Object.keys(KIND_LABEL) as LevelKind[]).map((k) => <button key={k} type="button" onClick={() => addLv(k)}><Plus size={14} aria-hidden="true" /> {KIND_LABEL[k]}</button>)}</div>
        {m.problem !== '' && <p className="ac-bad" role="alert">{m.problem}</p>}
        {m.rr !== null && (
          <div className="ac-calc" aria-label="Risk and reward">
            <div><small>Direction</small><b>{m.dir === 'buy' ? 'Buy' : 'Sell'}</b></div><div><small>Risk</small><b>{m.riskPips} pips</b></div><div><small>Reward</small><b>{m.rewardPips} pips</b></div>
            <div className={m.rr >= minRR ? 'is-good' : 'is-low'}><small>Risk : reward</small><b>1 : {m.rr}</b></div>
          </div>)}
        {m.rr !== null && m.rr < minRR && <p className="ac-bad">Below your minimum of 1 : {minRR}. The rules say to skip this one or move the take profit.</p>}
        {m.rr !== null && <button type="button" className="yk-btn" onClick={() => void apply()}><Send size={16} aria-hidden="true" /> Send to Daily Setup</button>}
      </section>
      <section className="ac-box"><h3>Checklist <small>{done} / {a.checklist.length}</small></h3>
        {a.checklist.length === 0 && <button type="button" className="yk-ghost" onClick={() => up({ checklist: DEFAULT_CHECKS.map((t) => ({ id: uid(), t, d: false })) })}>Use my standard checklist</button>}
        <ul className="ac-checks">{a.checklist.map((c) => (
          <li key={c.id}><label><input type="checkbox" checked={c.d} onChange={(e) => up({ checklist: a.checklist.map((x) => (x.id === c.id ? { ...x, d: e.target.checked } : x)) })} /><span>{c.t}</span></label>
            <button type="button" className="ac-x" aria-label="Remove item" onClick={() => up({ checklist: a.checklist.filter((x) => x.id !== c.id) })}><X size={15} aria-hidden="true" /></button></li>))}</ul>
        <form className="ac-addchk" onSubmit={(e) => { e.preventDefault(); if (chk.trim() !== '' && a.checklist.length < 40) { up({ checklist: [...a.checklist, { id: uid(), t: chk.trim().slice(0, 200), d: false }] }); setChk(''); } }}>
          <input className="yk-in" aria-label="New checklist item" placeholder="Add your own item" value={chk} maxLength={200} onChange={(e) => setChk(e.target.value)} /><button type="submit" className="yk-ghost">Add</button></form>
      </section>
      <section className="ac-box"><h3>Notes</h3>
        <textarea className="yk-in ac-notes" aria-label="Notes" rows={7} maxLength={20000} placeholder="Why this idea? What would prove it wrong?" value={a.notes} onChange={(e) => up({ notes: e.target.value })} /></section>
    </div>
  );
}

function NewsTab({ a }: Ctx) {
  const cache = useNewsCache();
  const [now, setNow] = useState<number>(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 15000); return () => window.clearInterval(t); }, []);
  const cur = currenciesOfPairs([a.pair]);
  const list = cache.events.filter((e) => cur.has(e.currency) && e.impact !== 'holiday' && e.at > now - 30 * 60000 && e.at < now + 7 * 86400000).sort((x, y) => x.at - y.at);
  const clash = list.find((e) => e.impact === 'high' && e.at >= now - 10 * 60000 && e.at <= now + 30 * 60000);
  return (
    <div className="ac-tab">
      <div className={'ac-newsflag ' + (clash ? 'is-bad' : 'is-good')} role="status">
        {clash ? clash.currency + ' ' + clash.title + ' (high impact) ' + (clash.at > now ? 'in ' + fmtCountdown(clash.at - now) : 'just released') + '. Wait before entering.' : 'No high-impact ' + [...cur].join('/') + ' news in the next 30 minutes.'}
      </div>
      <div className="ac-bar"><button type="button" className="yk-ghost" onClick={() => void refreshNews(true)}>Refresh news</button><a className="ac-link" href="/dashboard/news">Open the news page</a></div>
      <ul className="ac-news">{list.slice(0, 14).map((e) => (
        <li key={e.id} className={'is-' + e.impact}><time>{new Date(e.at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</time><span><b>{e.currency}</b> {e.title}</span><i>{IMPACT_LABEL[e.impact]}</i>{(e.forecast || e.previous) && <small>Forecast {e.forecast || '-'} · Previous {e.previous || '-'}</small>}</li>))}</ul>
      {list.length === 0 && <p className="ac-muted">No upcoming news for {[...cur].join(', ')} in the next 7 days, or the news feed has not loaded yet.</p>}
    </div>
  );
}

function FilesTab({ a, up, files, refresh }: Ctx) {
  const pick = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [arm, setArm] = useState<string>('');
  const [view, setView] = useState<AFile | null>(null);
  const url = useSigned(view?.storage_path);
  const add = async (fl: File[]) => {
    setBusy(true);
    for (const f of fl.slice(0, 10)) {
      if (f.size > MAX_BYTES) { signal('warning', f.name + ' is over 10 MB.', '', 'red'); continue; }
      const r = await uploadFile(a.id, f, f.name, f.type.startsWith('image/') ? 'screenshot' : 'file');
      if (r.error) signal('warning', r.error, '', 'red');
    }
    await refresh(); setBusy(false);
  };
  const open = async (f: AFile) => { if (f.content_type.startsWith('image/')) { setView(f); return; } const u = await (await import('./store')).signedUrl(f.storage_path); if (u) void openSite(u); };
  return (
    <div className="ac-tab">
      <div className="ac-bar"><button type="button" className="yk-btn" disabled={busy} onClick={() => pick.current?.click()}><Plus size={17} aria-hidden="true" /> {busy ? 'Uploading…' : 'Add files'}</button>
        <input ref={pick} type="file" multiple hidden accept="image/*,application/pdf,text/plain" onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ''; }} /><span className="ac-muted">Pictures, PDF or text. Up to 10 MB each.</span></div>
      {files.length === 0 && <div className="ac-empty"><h3>No files yet</h3><p>Keep screenshots, research notes and PDFs with the analysis they belong to.</p></div>}
      <ul className="ac-files">{files.map((f) => (
        <li key={f.id}>
          <button type="button" className="ac-fthumb" onClick={() => void open(f)} aria-label={'Open ' + f.file_name}>{f.content_type.startsWith('image/') ? <SignedImg path={f.storage_path} alt="" /> : <FileText size={26} aria-hidden="true" />}</button>
          <span className="ac-finfo"><b>{f.file_name}</b><small>{f.kind} · {fmtSize(f.size_bytes)} · {ago(f.created_at)}</small></span>
          {f.content_type.startsWith('image/') && <button type="button" className={'ac-x' + (a.cover_file === f.id ? ' is-on' : '')} aria-label="Use as cover" aria-pressed={a.cover_file === f.id} onClick={() => up({ cover_file: f.id })}><ImageIcon size={16} aria-hidden="true" /></button>}
          <button type="button" className={'ac-x' + (arm === f.id ? ' is-danger' : '')} aria-label={arm === f.id ? 'Tap again to delete' : 'Delete'} onClick={() => { if (arm === f.id) { setArm(''); void removeFile(f).then(async () => { if (a.cover_file === f.id) up({ cover_file: null }); await refresh(); }); } else { setArm(f.id); window.setTimeout(() => setArm(''), 2500); } }}><Trash2 size={16} aria-hidden="true" /></button>
        </li>))}</ul>
      {view && <div className="ac-sheetwrap" role="dialog" aria-modal="true" aria-label={view.file_name}><div className="ac-scrim" onClick={() => setView(null)} /><div className="ac-light">{url ? <img src={url} alt={view.file_name} /> : <p>Loading…</p>}<button type="button" className="yk-ghost" onClick={() => setView(null)}>Close</button></div></div>}
    </div>
  );
}

function CardTab({ a, files, refresh, up }: Ctx) {
  const [prev, setPrev] = useState<{ url: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const m = metrics(a.levels, spec(a.pair).pip);
  useEffect(() => () => { if (prev) URL.revokeObjectURL(prev.url); }, [prev]);
  const make = async () => {
    setBusy(true);
    const f = files.find((x) => x.id === a.markup.out) ?? files.find((x) => x.id === a.cover_file && x.content_type.startsWith('image/')) ?? files.find((x) => x.kind === 'screenshot');
    const pic = f ? await downloadBlob(f.storage_path) : null;
    const blob = await renderCard(a, { rrText: m.rr !== null ? '1 : ' + m.rr : '-', riskPips: m.riskPips, dir: m.dir }, pic);
    setBusy(false);
    if (!blob) { signal('warning', 'Could not make the card.', '', 'red'); return; }
    setPrev({ url: URL.createObjectURL(blob), blob });
  };
  const fname = (a.pair + '-' + a.timeframe + '-analysis.png');
  const share = async () => {
    if (!prev) return;
    const file = new File([prev.blob], fname, { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: a.title }); return; }
    } catch { return; }
    const l = document.createElement('a'); l.href = prev.url; l.download = fname; l.click();
  };
  const keep = async () => {
    if (!prev) return;
    const r = await uploadFile(a.id, prev.blob, fname, 'card');
    if (r.error) { signal('warning', r.error, '', 'red'); return; }
    await refresh(); signal('tick', 'Card saved in Files.', '', 'silver');
  };
  return (
    <div className="ac-tab">
      <div className="ac-bar">
        <button type="button" className="yk-btn" onClick={() => void make()} disabled={busy}>{busy ? 'Drawing…' : prev ? 'Refresh the card' : 'Create the card'}</button>
        {prev && <><button type="button" className="yk-ghost" onClick={() => void share()}><Share2 size={16} aria-hidden="true" /> Share</button><a className="yk-ghost ac-a" href={prev.url} download={fname}><Download size={16} aria-hidden="true" /> Download</a><button type="button" className="yk-ghost" onClick={() => void keep()}>Save in Files</button></>}
      </div>
      <div className="ac-colors" role="group" aria-label="Card colour">{ACCENTS.map((c) => <button key={c} type="button" className={'ac-sw' + (a.accent === c ? ' is-on' : '')} style={{ background: ACCENT_HEX[c] }} aria-label={'Colour ' + c} aria-pressed={a.accent === c} onClick={() => up({ accent: c })} />)}</div>
      {prev ? <img className="ac-cardprev" src={prev.url} alt="Analysis card" /> : <div className="ac-empty"><h3>A clean card for this analysis</h3><p>It shows the pair, bias, levels, risk to reward and your marked-up picture. Share it or keep it in Files.</p></div>}
    </div>
  );
}

export default function Workspace({ id, onBack }: { id: string; onBack: () => void }) {
  const [a, setA] = useState<Analysis | null>(null);
  const [files, setFiles] = useState<AFile[]>([]);
  const [tab, setTab] = useState<TabId>('plan');
  const [state, setState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [err, setErr] = useState<string>('');
  const [arm, setArm] = useState<boolean>(false);
  const dirty = useRef<Patch>({});
  const timer = useRef<number>(0);
  const busy = useRef<boolean>(false);

  useEffect(() => { let dead = false; void getOne(id).then((x) => { if (!dead) setA(x); }); void listFiles(id).then((x) => { if (!dead) setFiles(x); }); return () => { dead = true; }; }, [id]);
  const refresh = useCallback(async () => { setFiles(await listFiles(id)); }, [id]);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (busy.current || Object.keys(dirty.current).length === 0) return;
    busy.current = true;
    const p = dirty.current; dirty.current = {};
    const e = await saveAnalysis(id, p);
    busy.current = false;
    if (e !== '') { dirty.current = { ...p, ...dirty.current }; setState('error'); setErr(e); return; }
    setErr('');
    if (Object.keys(dirty.current).length > 0) void flush(); else setState('saved');
  }, [id]);
  const up = useCallback((p: Patch) => {
    setA((x) => (x ? { ...x, ...p } : x));
    dirty.current = { ...dirty.current, ...p };
    setState('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), 900);
  }, [flush]);
  useEffect(() => {
    const vis = () => { if (document.hidden) void flush(); };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); void flush(); };
  }, [flush]);

  if (!a) return <div className="ac-lib"><button type="button" className="ac-back" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /> All analyses</button><p className="ac-muted">Loading…</p></div>;
  const tabs: { id: TabId; label: string }[] = [{ id: 'plan', label: 'Plan' }, { id: 'chart', label: 'Chart' }, { id: 'markup', label: 'Markup' }, { id: 'news', label: 'News' }, { id: 'files', label: 'Files' }, { id: 'card', label: 'Card' }, ...(a.pair === 'XAUUSD' ? [{ id: 'engine' as TabId, label: 'Gold engine' }] : [])];
  const ctx: Ctx = { a, up, files, refresh };
  return (
    <div className="ac-ws" style={{ ['--ac' as string]: ACCENT_HEX[a.accent] }}>
      <div className="ac-wshead">
        <button type="button" className="ac-back" onClick={() => { void flush().then(onBack); }}><ArrowLeft size={18} aria-hidden="true" /> All analyses</button>
        <span className={'ac-save is-' + state} role="status">{state === 'saved' ? 'Saved' : state === 'saving' ? 'Saving…' : 'Not saved'}</span>
      </div>
      <div className="ac-titlebar">
        <PairAvatar pair={a.pair} accent={a.accent} bias={a.bias} size={56} />
        <div className="ac-titlefields">
          <input className="ac-title" aria-label="Title" value={a.title} maxLength={120} onChange={(e) => up({ title: e.target.value.slice(0, 120) || 'Untitled analysis' })} />
          <div className="ac-meta"><span>{pairLabel(a.pair)} · {a.timeframe}</span>
            <select className="yk-in" aria-label="Status" value={a.status} onChange={(e) => up({ status: e.target.value as Analysis['status'] })}>{STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select></div>
        </div>
        <button type="button" className={'ac-star' + (a.starred ? ' is-on' : '')} aria-pressed={a.starred} aria-label={a.starred ? 'Remove star' : 'Star'} onClick={() => up({ starred: !a.starred })}><Star size={20} aria-hidden="true" /></button>
      </div>
      {err !== '' && <div className="ac-err" role="alert">{err} <button type="button" className="ac-link" onClick={() => void flush()}>Try saving again</button></div>}
      <div className="ac-tabs" role="tablist" aria-label="Analysis tools">{tabs.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
      {tab === 'plan' && <PlanTab {...ctx} />}
      {tab === 'chart' && <ChartTab {...ctx} />}
      {tab === 'markup' && <MarkupTab {...ctx} />}
      {tab === 'news' && <NewsTab {...ctx} />}
      {tab === 'files' && <FilesTab {...ctx} />}
      {tab === 'card' && <CardTab {...ctx} />}
      {tab === 'engine' && <Suspense fallback={<p className="ac-muted">Loading…</p>}><GoldEngine /></Suspense>}
      <div className="ac-danger">
        <button type="button" className={'yk-ghost' + (arm ? ' is-danger' : '')} onClick={() => { if (arm) { void removeAnalysis(id).then((e) => { if (e === '') onBack(); else setErr(e); }); } else { setArm(true); window.setTimeout(() => setArm(false), 3000); } }}><Trash2 size={16} aria-hidden="true" /> {arm ? 'Tap again to delete this analysis and its files' : 'Delete this analysis'}</button>
      </div>
    </div>
  );
}
// yk-eof
