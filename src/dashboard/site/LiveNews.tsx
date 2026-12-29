import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { PRESETS, asSource } from '../live/presets';
import { watchUrl } from '../live/source';

type St = 'idle' | 'loading' | 'playing' | 'blocked';
const SITE = PRESETS.filter((p) => ['Bloomberg TV', 'CNBC Television', 'Sky News', 'Al Jazeera English', 'DW News', 'France 24'].includes(p.name));

export default function LiveNews() {
  const [ref, setRef] = useState<string>(() => { let last = ''; try { last = localStorage.getItem('yk.site.tv.v1') ?? ''; } catch { /* none */ } return SITE.find((p) => p.ref === last)?.ref ?? SITE.find((p) => p.name === 'Al Jazeera English')?.ref ?? SITE[0].ref; });
  useEffect(() => { try { localStorage.setItem('yk.site.tv.v1', ref); } catch { /* full */ } }, [ref]);
  const [on, setOn] = useState<boolean>(false);
  const [st, setSt] = useState<St>('idle');
  const fr = useRef<HTMLIFrameElement | null>(null);
  const cur = SITE.find((p) => p.ref === ref) ?? SITE[0];
  useEffect(() => {
    if (!on) return;
    setSt('loading');
    const h = (e: MessageEvent): void => {
      if (!fr.current || e.source !== fr.current.contentWindow) return;
      const m = e.data as { yk?: string; type?: string } | null;
      if (!m || m.yk !== 'live') return;
      if (m.type === 'playing') setSt('playing'); else if (m.type === 'error') setSt('blocked');
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, [on, ref]);
  return (
    <div className="st-live">
      <div className="st-screen">
        {on
          ? <iframe key={ref} ref={fr} title={cur.name + ' live'} src={'/live-player.html?channel=' + encodeURIComponent(ref)} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          : <button type="button" className="st-play" onClick={() => setOn(true)} aria-label={'Watch ' + cur.name + ' live'}><span><Play size={26} aria-hidden="true" /></span><b>Watch {cur.name}</b><small>Live news video</small></button>}
      </div>
      <div className="st-chips" role="group" aria-label="Choose a news channel">
        {SITE.map((p) => <button key={p.ref} type="button" className={p.ref === ref ? 'is-on' : ''} onClick={() => { setRef(p.ref); setSt(on ? 'loading' : 'idle'); }}>{p.name}</button>)}
      </div>
      {st === 'blocked' && (
        <p className="st-note" role="status">{cur.name} is not playing here. It may not be broadcasting right now, or it does not allow other websites to show it. Pick another channel, or <a href={watchUrl(asSource(cur))} target="_blank" rel="noopener noreferrer">watch it on YouTube <ExternalLink size={13} aria-hidden="true" /></a>.</p>
      )}
      <p className="st-fine">Video comes from each channel's own official YouTube stream. A channel plays only while it is broadcasting.</p>
    </div>
  );
}
// yk-eof
