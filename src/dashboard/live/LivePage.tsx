import { useState } from 'react';
import { ClipboardPaste, ExternalLink, Play, Star, Trash2, Tv } from 'lucide-react';
import { openOutside } from './LiveDock';
import { PRESETS, asSource, setFavourite, useFavourite } from './presets';
import { player, usePlayer } from './playerStore';
import { addSource, parseSource, removeSource, useSources, watchUrl } from './source';
import type { LiveSource } from './source';
import './live.css';

export default function LivePage() {
  const list = useSources();
  const st = usePlayer();
  const fav = useFavourite();
  const favP = PRESETS.find((x) => x.ref === fav) ?? PRESETS[0];
  const [url, setUrl] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [err, setErr] = useState<string>('');
  const go = () => {
    const p = parseSource(url);
    if (!p.ok) { setErr(p.why); return; }
    setErr('');
    const s = addSource(p, name, url.trim());
    player.play(s);
    setUrl(''); setName('');
  };
  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); setUrl(t.trim()); setErr(''); } catch { setErr('Your phone did not allow pasting. Press and hold in the box, then choose Paste.'); }
  };
  const play = (s: LiveSource) => { player.play(s); };
  return (
    <div className="yk-page lv-page">
      <div className="yk-hero"><h1>Live News</h1><span className="yk-chip">Watch while news is released</span></div>

      <section className="lv-card">
        <h2><Tv size={18} aria-hidden="true" /> Now playing</h2>
        {st.current
          ? <p>{st.current.name}. It keeps playing small while you open other sections, such as News. Use the buttons on the player to make it bigger or smaller, or close it.</p>
          : <p>Nothing is playing. Press Watch live now, or pick a channel.</p>}
        {st.current && <div className="lv-row"><button type="button" className="yk-btn" onClick={() => player.mode(st.mode === 'big' ? 'mini' : 'big')}>{st.mode === 'big' ? 'Make it small' : 'Make it big'}</button><button type="button" className="yk-ghost" onClick={() => player.close()}>Close video</button></div>}
      </section>

      <section className="lv-card">
        <button type="button" className="yk-btn lv-now" onClick={() => player.play(asSource(favP))}><Play size={18} /> Watch live now: {favP.name}</button>
        <h2>Live news channels</h2>
        <div className="lv-tiles">{PRESETS.map((c) => (
          <div key={c.ref} className={'lv-tile' + (st.current?.ref === c.ref ? ' is-on' : '')}>
            <button type="button" className="lv-tilemain" onClick={() => player.play(asSource(c))}><i className="lv-dot" aria-hidden="true" /><span><b>{c.name}</b><small>{c.note}</small></span></button>
            <button type="button" className={'lv-ic' + (fav === c.ref ? ' is-fav' : '')} aria-label={fav === c.ref ? c.name + ' is your main channel' : 'Make ' + c.name + ' my main channel'} aria-pressed={fav === c.ref} onClick={() => setFavourite(c.ref)}><Star size={18} /></button>
            <button type="button" className="lv-ic" aria-label={'Open ' + c.name + ' in YouTube'} title="Open in YouTube" onClick={() => void openOutside(watchUrl(asSource(c)))}><ExternalLink size={18} /></button>
          </div>
        ))}</div>
        <p className="lv-fine">Tap a channel and it plays what that channel is broadcasting live. The app cannot tell whether a channel is live at this moment; if it is not, the player says so, and you can tap another channel. The star picks the channel for the big button.</p>
      </section>

      <details className="lv-card lv-own">
        <summary>Use my own link</summary>
        <div className="lv-row">
          <input className="yk-in" value={url} onChange={(e) => { setUrl(e.target.value); setErr(''); }} placeholder="Paste a YouTube link" aria-label="Link to the live video" inputMode="url" autoCapitalize="off" />
          <button type="button" className="yk-ghost" onClick={() => void paste()}><ClipboardPaste size={16} /> Paste</button>
        </div>
        <input className="yk-in" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Name (optional)" aria-label="Name" />
        {err !== '' && <p className="lv-err" role="alert">{err}</p>}
        <button type="button" className="yk-btn" disabled={url.trim() === ''} onClick={go}><Play size={16} /> Watch</button>
        <p className="lv-fine">Works with YouTube video and live links, YouTube links that contain /channel/UC…, and direct .mp4 or .webm links.</p>
      </details>

      <section className="lv-card">
        <h2>My own links</h2>
        {list.length === 0 && <p className="lv-fine">None saved yet. Links you add above are saved on this phone.</p>}
        <ul className="lv-list">{list.map((s) => (
          <li key={s.id}>
            <button type="button" className="lv-main" onClick={() => play(s)}><Play size={16} aria-hidden="true" /><span><b>{s.name}</b><small>{s.kind === 'yt-channel' ? 'YouTube channel live' : s.kind === 'yt-video' ? 'YouTube' : 'Video file'}</small></span></button>
            <button type="button" className="lv-ic" aria-label={'Open ' + s.name + ' in YouTube'} onClick={() => void openOutside(watchUrl(s))}><ExternalLink size={16} /></button>
            <button type="button" className="lv-ic" aria-label={'Remove ' + s.name} onClick={() => removeSource(s.id)}><Trash2 size={16} /></button>
          </li>
        ))}</ul>
      </section>
    </div>
  );
}
// yk-eof
