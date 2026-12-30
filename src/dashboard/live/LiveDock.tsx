import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, PictureInPicture2, RotateCw, SkipForward, X } from 'lucide-react';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { PRESETS, asSource } from './presets';
import { player, usePlayer } from './playerStore';
import { playerUrl, watchUrl } from './source';
import './live.css';
import { usePip } from './pip';

export async function openOutside(url: string): Promise<void> {
  try { await Browser.open({ url }); } catch { window.open(url, '_blank', 'noopener,noreferrer'); }
}

type Status = 'loading' | 'ready' | 'playing' | 'slow' | 'blocked' | 'gone';
const SLOW_MS = 15000;

/** What the player page told us, in words a trader can act on. */
function say(st: Status, name: string): string {
  if (st === 'blocked') return name + ' did not start. It is probably not broadcasting right now, or YouTube blocks it here. Try the next channel, or open it in YouTube.';
  if (st === 'gone') return 'That video is not available any more. Try a channel from the list.';
  if (st === 'slow') return 'The player page did not load. Check your internet, then press reload, or open it in YouTube.';
  return '';
}

export default function LiveDock() {
  const st = usePlayer();
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [status, setStatus] = useState<Status>('loading');
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const s = st.current;
  const key = s ? s.ref + ':' + st.nonce : '';
  const pip = usePip(s !== null, () => player.close());

  useEffect(() => {
    if (!s || s.kind === 'file') return;
    setStatus('loading');
    const slow = window.setTimeout(() => setStatus((x) => (x === 'loading' ? 'slow' : x)), SLOW_MS);
    const on = (e: MessageEvent): void => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const m = e.data as { yk?: string; type?: string; code?: number } | null;
      if (!m || m.yk !== 'live') return;
      if (m.type === 'loaded') setStatus((x) => (x === 'loading' || x === 'slow' ? 'ready' : x));
      else if (m.type === 'playing') setStatus('playing');
      else if (m.type === 'error') setStatus(m.code === 100 ? 'gone' : 'blocked');
    };
    window.addEventListener('message', on);
    return () => { window.clearTimeout(slow); window.removeEventListener('message', on); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const next = useCallback(() => {
    const i = PRESETS.findIndex((c) => c.ref === s?.ref);
    player.play(asSource(PRESETS[(i + 1) % PRESETS.length]));
  }, [s?.ref]);

  if (!s) return null;
  const mini = st.mode === 'mini';
  const url = playerUrl(s, Capacitor.isNativePlatform());
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mini || (e.target as HTMLElement).closest('button')) return;
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d) return;
    const lim = { x: window.innerWidth - 120, y: window.innerHeight - 160 };
    setPos({ x: Math.max(-lim.x, Math.min(40, d.ox + e.clientX - d.sx)), y: Math.max(-lim.y, Math.min(60, d.oy + e.clientY - d.sy)) });
  };
  const up = () => { drag.current = null; };
  const note = say(status, s.name);
  return (
    <div className={'lv-dock ' + (mini ? 'is-mini' : 'is-big')} style={mini ? { transform: 'translate(' + pos.x + 'px,' + pos.y + 'px)' } : undefined} role="region" aria-label="Live news player" data-status={status}>
      <div className="lv-bar" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span className="lv-title"><i className={'lv-dot' + (status === 'playing' ? ' is-on' : '')} aria-hidden="true" />{s.name}</span>
        <button type="button" onClick={() => player.reload()} aria-label="Reload video"><RotateCw size={16} /></button>
        <button type="button" onClick={() => void openOutside(watchUrl(s))} aria-label="Open in YouTube or browser"><ExternalLink size={16} /></button>
        <button type="button" onClick={() => player.mode(mini ? 'big' : 'mini')} aria-label={mini ? 'Make the player bigger' : 'Make the player small'}>{mini ? <Maximize2 size={16} /> : <Minimize2 size={16} />}</button>
        {pip.supported && <button type="button" onClick={pip.enter} aria-label="Float over other apps" title="Float over other apps"><PictureInPicture2 size={16} /></button>}
        <button type="button" onClick={() => player.close()} aria-label="Close the live video"><X size={17} /></button>
      </div>
      <div className="lv-frame">
        {url === null
          ? <video key={st.nonce} src={s.ref} controls autoPlay playsInline />
          : <iframe key={st.nonce} ref={frame} title={s.name} src={url} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
        {url !== null && status === 'loading' && <div className="lv-wait" aria-hidden="true"><i /></div>}
      </div>
      {note !== '' && (
        <div className="lv-note" role="status">
          <p>{note}</p>
          <div className="lv-noterow">
            <button type="button" onClick={next}><SkipForward size={15} aria-hidden="true" /> Next channel</button>
            <button type="button" onClick={() => void openOutside(watchUrl(s))}><ExternalLink size={15} aria-hidden="true" /> Open in YouTube</button>
          </div>
        </div>
      )}
      {!mini && <div className="lv-switch" role="group" aria-label="Switch channel">{PRESETS.map((c) => <button key={c.ref} type="button" className={s.ref === c.ref ? 'is-on' : ''} onClick={() => player.play(asSource(c))}>{c.name}</button>)}</div>}
      {!mini && note === '' && <p className="lv-hint">A channel plays only while it is broadcasting live. If one does not start, tap another channel.</p>}
    </div>
  );
}
// yk-eof
