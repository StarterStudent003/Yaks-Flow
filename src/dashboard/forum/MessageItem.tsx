import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, CheckCheck, Download, File as FileIcon, MapPin, Pause, Pin, Play, RotateCcw, X } from 'lucide-react';
import { api } from './backend';
import Avatar from './Avatar';
import { fmtBytes, fmtDur } from './media';
import { useUrls } from './useUrls';
import type { FAttachment, FMessage, FProfile } from './types';

export const hhmm = (iso: string): string => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const RATES = [1, 1.5, 2];
const BAR_COUNT = 34;

/** Turns the saved levels (0..9 whole numbers, or 0..1 decimals) into BAR_COUNT heights from 14 to 100 percent. */
export function waveHeights(raw: number[] | null | undefined): number[] {
  const src = raw && raw.length > 0 ? raw.map((v) => Math.max(0, Number(v) || 0)) : Array.from({ length: BAR_COUNT }, (_, i) => 3 + ((i * 7) % 5));
  const out: number[] = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const a = Math.floor((i / BAR_COUNT) * src.length);
    const b = Math.max(a + 1, Math.floor(((i + 1) / BAR_COUNT) * src.length));
    let m = 0, n = 0;
    for (let j = a; j < b && j < src.length; j++) { m = Math.max(m, src[j]); n += src[j]; }
    out.push(0.6 * m + 0.4 * (n / Math.max(1, Math.min(b, src.length) - a)));
  }
  const top = Math.max(...out, 0.0001);
  return out.map((v) => Math.round(14 + 86 * Math.sqrt(v / top)));
}

function Voice({ a, url }: { a: FAttachment; url: string | undefined }) {
  const el = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState<boolean>(false);
  const [pos, setPos] = useState<number>(0);
  const [now, setNow] = useState<number>(0);
  const [rate, setRate] = useState<number>(1);
  const bars = useMemo(() => waveHeights(a.waveform), [a.waveform]);
  const total = (a.duration_ms ?? 0) / 1000;
  const lenOf = (x: HTMLAudioElement | null): number => (x && Number.isFinite(x.duration) && x.duration > 0 ? x.duration : total);
  const toggle = () => {
    const x = el.current; if (!x || !url) return;
    if (x.paused) { x.playbackRate = rate; void x.play().catch(() => setOn(false)); } else x.pause();
  };
  const cycle = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    setRate(next);
    if (el.current) el.current.playbackRate = next;
  };
  const seek = (clientX: number, box: DOMRect) => {
    const x = el.current; if (!x || !url || box.width <= 0) return;
    const r = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    const len = lenOf(x); if (len <= 0) return;
    try { x.currentTime = r * len; } catch { /* not loaded yet */ }
    setPos(r); setNow(r * len);
  };
  const shown = on || pos > 0 ? now * 1000 : (a.duration_ms ?? 0);
  return (
    <div className={'fm-voice' + (on ? ' is-playing' : '')}>
      <button type="button" className="fm-play" onClick={toggle} disabled={!url} aria-label={on ? 'Pause voice message' : 'Play voice message'}>{on ? <Pause size={20} /> : <Play size={20} />}</button>
      <div className="fm-vmid">
        <div className="fm-wave" role="slider" aria-label="Voice message position" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos * 100)} tabIndex={0}
          onPointerDown={(e) => seek(e.clientX, e.currentTarget.getBoundingClientRect())}
          onKeyDown={(e) => { const x = el.current; if (!x) return; if (e.key === 'ArrowRight') x.currentTime = Math.min(lenOf(x), x.currentTime + 5); if (e.key === 'ArrowLeft') x.currentTime = Math.max(0, x.currentTime - 5); }}>
          {bars.map((h, i) => <i key={i} className={(i + 0.5) / bars.length <= pos ? 'is-done' : ''} style={{ height: h + '%' }} />)}
          <b className="fm-knob" style={{ left: pos * 100 + '%' }} />
        </div>
        <span className="fm-dur">{fmtDur(shown)}</span>
      </div>
      <button type="button" className="fm-rate" onClick={cycle} aria-label={'Playback speed ' + rate + ' times, tap to change'}>{rate === 1.5 ? '1.5x' : rate + 'x'}</button>
      {url && <audio ref={el} src={url} preload="metadata" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setPos(0); setNow(0); }}
        onTimeUpdate={(e) => { const x = e.currentTarget; const len = lenOf(x); setNow(x.currentTime); setPos(len > 0 ? Math.min(1, x.currentTime / len) : 0); }} />}
    </div>
  );
}

function Media({ m, onOpen }: { m: FMessage; onOpen: (a: FAttachment, url: string) => void }) {
  const urls = useUrls(m.attachments.map((a) => a.path));
  const imgs = m.attachments.filter((a) => a.kind === 'image');
  return (
    <div className="fm-media">
      {imgs.length > 0 && (
        <div className={'fm-imgs n' + Math.min(imgs.length, 4)}>
          {imgs.slice(0, 4).map((a) => (
            <button key={a.id} type="button" className="fm-img" onClick={() => urls[a.path] && onOpen(a, urls[a.path])} aria-label={'Open photo ' + a.name}
              style={imgs.length === 1 && a.width && a.height ? { aspectRatio: a.width + '/' + a.height } : undefined}>
              {urls[a.path] ? <img src={urls[a.path]} alt={a.name} loading="lazy" decoding="async" draggable={false} /> : <span className="fm-shim" />}
              {imgs.length > 4 && a === imgs[3] && <b className="fm-more">+{imgs.length - 3}</b>}
            </button>
          ))}
        </div>
      )}
      {m.attachments.filter((a) => a.kind === 'video').map((a) => (
        <div key={a.id} className="fm-video">{urls[a.path] ? <video src={urls[a.path]} controls playsInline preload="metadata" /> : <span className="fm-shim" />}</div>
      ))}
      {m.attachments.filter((a) => a.kind === 'audio').map((a) => <Voice key={a.id} a={a} url={urls[a.path]} />)}
      {m.attachments.filter((a) => a.kind === 'file').map((a) => (
        <a key={a.id} className="fm-file" href={urls[a.path] ?? '#'} target="_blank" rel="noopener noreferrer" download={a.name} aria-disabled={!urls[a.path]}>
          <span className="fm-fi"><FileIcon size={20} /></span>
          <span className="fm-fn"><b>{a.name}</b><small>{fmtBytes(a.size)}</small></span><Download size={16} />
        </a>
      ))}
    </div>
  );
}

function Poll({ m, onChange }: { m: FMessage; onChange: (x: FMessage) => void }) {
  const p = m.poll;
  const [busy, setBusy] = useState<boolean>(false);
  if (!p) return null;
  const total = p.options.reduce((s, o) => s + o.votes, 0);
  const closed = p.closes_at !== null && Date.parse(p.closes_at) < Date.now();
  const vote = async (id: string, on: boolean) => {
    if (busy || closed) return;
    setBusy(true);
    try { onChange(await api.vote(m.id, id, on)); } catch { /* the toast shows from the caller */ } finally { setBusy(false); }
  };
  return (
    <div className="fm-poll">
      <b>{p.question}</b><small>{p.multiple ? 'Choose several' : 'Choose one'}{closed ? ' · Closed' : ''}</small>
      {p.options.map((o) => (
        <button key={o.id} type="button" className={'fm-opt' + (o.mine ? ' is-mine' : '')} disabled={closed || busy} onClick={() => void vote(o.id, !o.mine)} aria-pressed={o.mine}>
          <i style={{ width: (total === 0 ? 0 : Math.round((o.votes / total) * 100)) + '%' }} />
          <span>{o.mine && <Check size={14} />} {o.label}</span><em>{o.votes}</em>
        </button>
      ))}
      <small>{p.voters} {p.voters === 1 ? 'voter' : 'voters'}</small>
    </div>
  );
}

function EventCard({ m, onChange }: { m: FMessage; onChange: (x: FMessage) => void }) {
  const e = m.event;
  const [busy, setBusy] = useState<boolean>(false);
  if (!e) return null;
  const go = async (s: 'going' | 'maybe' | 'no') => {
    if (busy) return;
    setBusy(true);
    try { onChange(await api.rsvp(m.id, e.mine === s ? null : s)); } catch { /* ignore */ } finally { setBusy(false); }
  };
  const d = new Date(e.starts_at);
  return (
    <div className="fm-event">
      <div className="fm-date"><b>{d.getDate()}</b><small>{d.toLocaleDateString([], { month: 'short' })}</small></div>
      <div className="fm-evbody">
        <b>{e.title}</b>
        <span><Calendar size={14} /> {d.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span>
        {e.location !== '' && <span><MapPin size={14} /> {e.location}</span>}
        {e.description !== '' && <p>{e.description}</p>}
        <div className="fm-rsvp">
          {(['going', 'maybe', 'no'] as const).map((s) => (
            <button key={s} type="button" disabled={busy} className={e.mine === s ? 'is-on' : ''} onClick={() => void go(s)} aria-pressed={e.mine === s}>
              {s === 'going' ? 'Going' : s === 'maybe' ? 'Maybe' : "Can't"} · {e[s]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Body({ text, byName, meName }: { text: string; byName: Map<string, FProfile>; meName: string }) {
  const parts = text.split(/(@[a-z0-9_]{3,24}|https?:\/\/[^\s<]+)/gi);
  return (
    <>
      {parts.map((p, i) => {
        if (/^https?:\/\//i.test(p)) return <a key={i} href={p} target="_blank" rel="noopener noreferrer">{p}</a>;
        if (p.startsWith('@') && byName.has(p.slice(1).toLowerCase())) return <span key={i} className={'fm-mention' + (p.slice(1).toLowerCase() === meName ? ' is-me' : '')}>{p}</span>;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

interface Props {
  m: FMessage; author: FProfile | undefined; me: string; meName: string; byName: Map<string, FProfile>; byId: (id: string | null) => FProfile | undefined;
  first: boolean; last: boolean; flash: boolean; canMod: boolean; showName: boolean;
  onMenu: (m: FMessage, at: { x: number; y: number }) => void; onReact: (m: FMessage, e: string) => void; onOpenMedia: (a: FAttachment, url: string) => void;
  onJump: (id: string) => void; onProfile: (id: string) => void; onChange: (m: FMessage) => void; onRetry: (t: string) => void; onDiscard: (t: string) => void;
  receipt: 'sent' | 'delivered' | 'read'; onReply: (m: FMessage) => void;
}

function MessageItemBase(p: Props) {
  const { m } = p;
  const mine = m.user_id === p.me;
  const timer = useRef<number>(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const row = useRef<HTMLDivElement | null>(null);
  const dx = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (m.kind === 'system') return <div className="fm-sys">{m.body}</div>;
  const down = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = window.setTimeout(() => { if (start.current) p.onMenu(m, { x: start.current.x, y: start.current.y }); }, 450);
  };
  // Swipe right on a message to reply to it (touch only), like WhatsApp.
  const move = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    const ddx = e.clientX - s.x; const ddy = e.clientY - s.y;
    if (e.pointerType === 'touch' && ddx > 12 && Math.abs(ddy) < 24 && !m.pending && m.deleted_at === null) {
      window.clearTimeout(timer.current);
      dx.current = Math.min(ddx, 84);
      if (row.current) { row.current.style.transition = 'none'; row.current.style.transform = 'translateX(' + dx.current + 'px)'; row.current.classList.toggle('is-swipe', dx.current > 60); }
      return;
    }
    if (Math.hypot(ddx, ddy) > 10 && dx.current === 0) { window.clearTimeout(timer.current); start.current = null; }
  };
  const up = () => {
    window.clearTimeout(timer.current); start.current = null;
    if (dx.current > 60) p.onReply(m);
    dx.current = 0;
    if (row.current) { row.current.style.transition = 'transform .18s ease'; row.current.style.transform = ''; row.current.classList.remove('is-swipe'); }
  };
  const deleted = m.deleted_at !== null;
  const reply = m.reply;
  return (
    <div ref={row} id={'m-' + m.id} className={'fm-row' + (mine ? ' is-mine' : '') + (p.first ? ' is-first' : '') + (p.flash ? ' is-flash' : '')}>
      <div className="fm-avc">{!mine && p.last ? <button type="button" className="fm-avbtn" onClick={() => m.user_id && p.onProfile(m.user_id)} aria-label={'Open profile of ' + (p.author?.display_name ?? 'member')}><Avatar p={p.author} size={36} /></button> : null}</div>
      <div className={'fm-bub' + (p.first ? ' is-top' : '') + (p.last ? ' is-end' : '') + (m.kind !== 'text' && m.kind !== 'poll' && m.kind !== 'event' && m.kind !== 'audio' && m.body === '' ? ' is-bare' : '') + (m.pinned_at ? ' is-pin' : '')}
        onContextMenu={(e) => { e.preventDefault(); p.onMenu(m, { x: e.clientX, y: e.clientY }); }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        {!mine && p.showName && <button type="button" className="fm-name" style={{ color: p.author?.accent }} onClick={() => m.user_id && p.onProfile(m.user_id)}>
          {p.author?.display_name ?? 'Former member'}{p.author && p.author.rank >= 1 && <em className={'fm-role r' + p.author.rank}>{p.author.rank === 3 ? 'Owner' : p.author.rank === 2 ? 'Admin' : 'Mod'}</em>}
        </button>}
        {deleted ? <p className="fm-deleted">This message was deleted</p> : (
          <>
            {reply && <button type="button" className="fm-quote" onClick={() => p.onJump(reply.id)}>
              <b>{p.byId(reply.user_id)?.display_name ?? 'Member'}</b>
              <span>{reply.deleted ? 'Deleted message' : reply.snippet !== '' ? reply.snippet : reply.kind === 'image' ? 'Photo' : reply.kind === 'video' ? 'Video' : reply.kind === 'audio' ? 'Voice message' : 'File'}</span>
            </button>}
            {m.attachments.length > 0 && <Media m={m} onOpen={p.onOpenMedia} />}
            {m.poll && <Poll m={m} onChange={p.onChange} />}
            {m.event && <EventCard m={m} onChange={p.onChange} />}
            {m.body !== '' && m.kind !== 'poll' && m.kind !== 'event' && <p className="fm-text"><Body text={m.body} byName={p.byName} meName={p.meName} /></p>}
          </>
        )}
        <span className="fm-meta">{m.pinned_at && <Pin size={11} />}{m.edited_at && !deleted ? 'edited · ' : ''}{hhmm(m.created_at)}{mine && !deleted && (m.pending ? <small> …</small> : p.receipt === 'sent' ? <Check size={14} className="fm-tick" aria-label="Sent" /> : <CheckCheck size={15} className={'fm-tick' + (p.receipt === 'read' ? ' is-read' : '')} aria-label={p.receipt === 'read' ? 'Read' : 'Delivered'} />)}</span>
        {m.failed && <span className="fm-fail" role="alert">Not sent. <button type="button" onClick={() => p.onRetry(m.temp ?? m.id)}><RotateCcw size={12} /> Retry</button> <button type="button" onClick={() => p.onDiscard(m.temp ?? m.id)}><X size={12} /> Remove</button></span>}
        {!deleted && !m.pending && (
          <div className="fm-hover" role="toolbar" aria-label="Message actions">
            <button type="button" onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); p.onMenu(m, { x: r.left, y: r.bottom }); }} aria-label="More actions">⋯</button>
          </div>
        )}
      </div>
      {!deleted && m.reactions.length > 0 && (
        <div className="fm-reacts">
          {m.reactions.map((r) => <button key={r.emoji} type="button" className={r.mine ? 'is-mine' : ''} onClick={() => p.onReact(m, r.emoji)} aria-pressed={r.mine}>{r.emoji} <b>{r.count}</b></button>)}
        </div>
      )}
    </div>
  );
}
export default memo(MessageItemBase);
// yk-eof
