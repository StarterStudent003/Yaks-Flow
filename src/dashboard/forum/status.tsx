import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Eye, Plus, Trash2, Type, X } from 'lucide-react';
import { api } from './backend';
import Avatar from './Avatar';
import { useExtras } from './extras';
import { shrinkImage } from './media';
import Sheet from './Sheet';
import { useForum } from './store';
import { signal } from '../notify';

export const STATUS_BG = ['#1457E8', '#0A3FBF', '#082255', '#2E9E6B', '#C8192E', '#7544A8', '#D6457A', '#1B1F2A'];
const ago = (iso: string): string => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  return Math.round(m / 60) + ' h ago';
};

export function StatusStrip({ onOpen, onNew }: { onOpen: (userId: string) => void; onNew: () => void }) {
  const f = useForum();
  const x = useExtras();
  if (!x.statusOk) return null;
  const mine = x.statuses.find((g) => g.user_id === f.meId);
  const others = x.statuses.filter((g) => g.user_id !== f.meId);
  return (
    <div className="fm-stories" role="list" aria-label="Status">
      <button type="button" role="listitem" className="fm-story" onClick={() => (mine ? onOpen(f.meId) : onNew())}>
        <span className={'fm-ring' + (mine ? ' is-seen' : ' is-none')}><Avatar p={f.me ?? undefined} size={46} />{!mine && <i className="fm-plus"><Plus size={12} /></i>}</span>
        <small>My status</small>
      </button>
      {mine && <button type="button" role="listitem" className="fm-story" onClick={onNew} aria-label="Add to my status"><span className="fm-ring is-none fm-addring"><Plus size={20} /></span><small>Add</small></button>}
      {others.map((g) => {
        const p = f.byId(g.user_id);
        return (
          <button key={g.user_id} type="button" role="listitem" className="fm-story" onClick={() => onOpen(g.user_id)}>
            <span className={'fm-ring' + (g.all_viewed ? ' is-seen' : '')}><Avatar p={p} size={46} /></span>
            <small>{(p?.display_name ?? 'Member').split(' ')[0]}</small>
          </button>
        );
      })}
    </div>
  );
}

export function StatusComposer({ onClose }: { onClose: () => void }) {
  const x = useExtras();
  const [mode, setMode] = useState<'text' | 'photo'>('text');
  const [body, setBody] = useState<string>('');
  const [bg, setBg] = useState<string>(STATUS_BG[0]);
  const [file, setFile] = useState<File | null>(null);
  const [prev, setPrev] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const pick = useRef<HTMLInputElement | null>(null);
  useEffect(() => { if (!file) { setPrev(''); return; } const u = URL.createObjectURL(file); setPrev(u); return () => URL.revokeObjectURL(u); }, [file]);
  const ok = mode === 'text' ? body.trim() !== '' : !!file;
  const go = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      if (mode === 'text') await api.statusPost('text', body.trim(), bg, null);
      else {
        const r = await shrinkImage(file as File, 1280, false);
        const path = await api.uploadStatus(r.blob);
        await api.statusPost('image', body.trim(), '#000000', path);
      }
      await x.refreshStatuses();
      signal('created', 'Status posted. It stays for 24 hours.', '', 'purple');
      onClose();
    } catch (e) { signal('warning', e instanceof Error ? e.message : 'The status could not be posted.', '', 'red'); } finally { setBusy(false); }
  };
  return (
    <Sheet title="New status" onClose={onClose}>
      <div className="yk-seg" role="group" aria-label="Status type">
        <button type="button" className={mode === 'text' ? 'is-on' : ''} onClick={() => setMode('text')}><Type size={15} /> Text</button>
        <button type="button" className={mode === 'photo' ? 'is-on' : ''} onClick={() => { setMode('photo'); if (!file) pick.current?.click(); }}><Camera size={15} /> Photo</button>
      </div>
      <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
      {mode === 'text' ? (
        <>
          <div className="fm-stprev" style={{ background: bg }}><textarea value={body} maxLength={700} placeholder="Type a status" aria-label="Status text" onChange={(e) => setBody(e.target.value)} /></div>
          <div className="fm-swatches" role="group" aria-label="Background colour">{STATUS_BG.map((c) => <button key={c} type="button" style={{ background: c }} className={bg === c ? 'is-on' : ''} onClick={() => setBg(c)} aria-label={'Colour ' + c} />)}</div>
        </>
      ) : (
        <>
          <div className="fm-stprev is-photo">{prev !== '' ? <img src={prev} alt="Preview" /> : <button type="button" className="yk-ghost" onClick={() => pick.current?.click()}><Camera size={18} /> Choose a photo</button>}</div>
          <input className="yk-in" value={body} maxLength={200} placeholder="Add a caption (optional)" aria-label="Caption" onChange={(e) => setBody(e.target.value)} />
        </>
      )}
      <p className="fm-muted">Everyone in the Forum can see it for 24 hours. You can see who viewed it.</p>
      <button type="button" className="yk-btn" disabled={!ok || busy} onClick={() => void go()}>{busy ? 'Posting…' : 'Post status'}</button>
    </Sheet>
  );
}

export function StatusViewer({ startUserId, onClose }: { startUserId: string; onClose: () => void }) {
  const f = useForum();
  const x = useExtras();
  const [order] = useState<string[]>(() => x.statuses.map((g) => g.user_id));
  const [gi, setGi] = useState<number>(() => Math.max(0, order.indexOf(startUserId)));
  const [ii, setIi] = useState<number>(() => {
    const g = x.statuses.find((s) => s.user_id === startUserId);
    const k = g ? g.items.findIndex((i) => !i.viewed) : -1;
    return k < 0 ? 0 : k;
  });
  const [url, setUrl] = useState<string>('');
  const [viewers, setViewers] = useState<{ user_id: string; viewed_at: string }[] | null>(null);
  const g = x.statuses.find((s) => s.user_id === order[gi]);
  const it = g ? g.items[Math.min(ii, g.items.length - 1)] : undefined;
  const mine = !!g && g.user_id === f.meId;
  const paused = viewers !== null;
  const dur = it?.kind === 'image' ? 7000 : 6000;
  const done = useCallback(() => { void x.refreshStatuses(); onClose(); }, [x, onClose]);

  const step = useCallback((dir: 1 | -1) => {
    if (!g) { done(); return; }
    if (dir === 1) {
      if (ii < g.items.length - 1) setIi(ii + 1);
      else if (gi < order.length - 1) { setGi(gi + 1); setIi(0); setViewers(null); } else done();
    } else if (ii > 0) setIi(ii - 1);
    else if (gi > 0) {
      const pg = x.statuses.find((s) => s.user_id === order[gi - 1]);
      setGi(gi - 1); setIi(pg ? pg.items.length - 1 : 0); setViewers(null);
    }
  }, [g, ii, gi, order, x.statuses, done]);
  const stepRef = useRef(step);
  stepRef.current = step;

  useEffect(() => {
    setUrl('');
    if (!it) return;
    if (!mine) void api.statusView(it.id).catch(() => { /* ignore */ });
    if (it.kind === 'image' && it.media_path) { const p = it.media_path; void api.statusUrls([p]).then((m) => setUrl(m[p] ?? '')).catch(() => { /* ignore */ }); }
  }, [it?.id, mine]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!it || paused) return;
    const t = window.setTimeout(() => stepRef.current(1), dur);
    return () => window.clearTimeout(t);
  }, [it?.id, paused, dur]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') done(); else if (e.key === 'ArrowRight') stepRef.current(1); else if (e.key === 'ArrowLeft') stepRef.current(-1); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [done]);

  const author = useMemo(() => (g ? f.byId(g.user_id) : undefined), [g, f]);
  if (!g || !it) return null;
  const del = async () => {
    try { await api.statusDelete(it.id); await x.refreshStatuses(); signal('saved', 'Status deleted', '', 'purple'); if (g.items.length <= 1) onClose(); else setIi(0); }
    catch (e) { signal('warning', e instanceof Error ? e.message : 'Could not delete.', '', 'red'); }
  };
  const openViewers = () => { void api.statusViewers(it.id).then(setViewers).catch(() => setViewers([])); };
  return createPortal(
    <div className="fm-sv" role="dialog" aria-modal="true" aria-label="Status" style={{ background: it.kind === 'text' ? it.bg : '#000' }}>
      <div className="fm-sv-bars" aria-hidden="true">
        {g.items.map((s, k) => <i key={s.id} className={k < ii ? 'is-done' : k === ii ? 'is-on' : ''}>{k === ii && <b key={it.id} style={{ animationDuration: dur + 'ms', animationPlayState: paused ? 'paused' : 'running' }} />}</i>)}
      </div>
      <header className="fm-sv-head">
        <Avatar p={author} size={38} />
        <span><b>{mine ? 'My status' : (author?.display_name ?? 'Member')}</b><small>{ago(it.created_at)}</small></span>
        <button type="button" className="fm-ic" onClick={done} aria-label="Close"><X size={22} /></button>
      </header>
      <div className="fm-sv-body" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); step(e.clientX - r.left < r.width / 3 ? -1 : 1); }}>
        {it.kind === 'text' ? <p className="fm-sv-text">{it.body}</p>
          : <>{url !== '' ? <img src={url} alt="Status" /> : <span className="fm-spin" role="status" aria-label="Loading" />}{it.body !== '' && <p className="fm-sv-cap">{it.body}</p>}</>}
      </div>
      {mine && (
        <footer className="fm-sv-foot">
          <button type="button" onClick={openViewers}><Eye size={18} /> {it.views ?? 0} {(it.views ?? 0) === 1 ? 'view' : 'views'}</button>
          <button type="button" onClick={() => void del()} aria-label="Delete this status"><Trash2 size={18} /></button>
        </footer>
      )}
      {viewers !== null && (
        <div className="fm-sv-viewers" role="dialog" aria-label="Viewers">
          <div><b>Viewed by {viewers.length}</b><button type="button" className="fm-ic" onClick={() => setViewers(null)} aria-label="Close"><X size={18} /></button></div>
          {viewers.length === 0 ? <p>No one yet.</p> : viewers.map((v) => { const p = f.byId(v.user_id); return <p key={v.user_id}><Avatar p={p} size={30} /> {p?.display_name ?? 'Member'} <small>{ago(v.viewed_at)}</small></p>; })}
        </div>
      )}
    </div>,
    document.body,
  );
}
// yk-eof
