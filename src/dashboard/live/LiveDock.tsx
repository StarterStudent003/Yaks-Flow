import { useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, RotateCw, X } from 'lucide-react';
import { Browser } from '@capacitor/browser';
import { PRESETS, asSource } from './presets';
import { player, usePlayer } from './playerStore';
import { embedUrl, watchUrl } from './source';
import './live.css';

export async function openOutside(url: string): Promise<void> {
  try { await Browser.open({ url }); } catch { window.open(url, '_blank', 'noopener,noreferrer'); }
}

export default function LiveDock() {
  const st = usePlayer();
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const s = st.current;
  if (!s) return null;
  const mini = st.mode === 'mini';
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
  return (
    <div className={'lv-dock ' + (mini ? 'is-mini' : 'is-big')} style={mini ? { transform: 'translate(' + pos.x + 'px,' + pos.y + 'px)' } : undefined} role="region" aria-label="Live news player">
      <div className="lv-bar" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span className="lv-title"><i className="lv-dot" aria-hidden="true" />{s.name}</span>
        <button type="button" onClick={() => player.reload()} aria-label="Reload video"><RotateCw size={16} /></button>
        <button type="button" onClick={() => void openOutside(watchUrl(s))} aria-label="Open in YouTube or browser"><ExternalLink size={16} /></button>
        <button type="button" onClick={() => player.mode(mini ? 'big' : 'mini')} aria-label={mini ? 'Make the player bigger' : 'Make the player small'}>{mini ? <Maximize2 size={16} /> : <Minimize2 size={16} />}</button>
        <button type="button" onClick={() => player.close()} aria-label="Close the live video"><X size={17} /></button>
      </div>
      <div className="lv-frame">
        {s.kind === 'file'
          ? <video key={st.nonce} src={s.ref} controls autoPlay playsInline />
          : <iframe key={st.nonce} title={s.name} src={embedUrl(s)} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
      </div>
      {!mini && <div className="lv-switch" role="group" aria-label="Switch channel">{PRESETS.map((c) => <button key={c.ref} type="button" className={s.ref === c.ref ? 'is-on' : ''} onClick={() => player.play(asSource(c))}>{c.name}</button>)}</div>}
      {!mini && <p className="lv-hint">If it says the video is unavailable, the channel may not allow playing outside YouTube. Press the arrow icon to open it in YouTube.</p>}
    </div>
  );
}
// yk-eof
