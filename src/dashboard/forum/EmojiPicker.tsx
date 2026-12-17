import { useMemo, useState } from 'react';
import { EMOJI_GROUPS, recentEmoji, rememberEmoji, searchEmoji } from './emoji';

export default function EmojiPicker({ onPick, onClose }: { onPick: (e: string) => void; onClose?: () => void }) {
  const [q, setQ] = useState<string>('');
  const [g, setG] = useState<string>('trading');
  const recent = useMemo(() => recentEmoji(), []);
  const list = q.trim() !== '' ? searchEmoji(q) : (EMOJI_GROUPS.find((x) => x.id === g)?.items ?? []).map((it) => { const i = it.indexOf(' '); return i < 0 ? it : it.slice(0, i); });
  const pick = (e: string) => { rememberEmoji(e); onPick(e); };
  return (
    <div className="fm-emoji" role="dialog" aria-label="Emoji">
      <div className="fm-emoji-top">
        <input className="yk-in" type="search" placeholder="Search emoji" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search emoji" />
        {onClose && <button type="button" className="fm-x" onClick={onClose} aria-label="Close emoji">✕</button>}
      </div>
      {q.trim() === '' && (
        <div className="fm-emoji-tabs" role="tablist">
          {EMOJI_GROUPS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={g === x.id} aria-label={x.label} title={x.label} className={g === x.id ? 'is-on' : ''} onClick={() => setG(x.id)}>{x.icon}</button>
          ))}
        </div>
      )}
      <div className="fm-emoji-grid">
        {q.trim() === '' && recent.length > 0 && g === 'trading' && (
          <>
            <p className="fm-emoji-h">Recent</p>
            <div className="fm-emoji-row">{recent.map((e) => <button key={'r' + e} type="button" onClick={() => pick(e)}>{e}</button>)}</div>
            <p className="fm-emoji-h">Trading</p>
          </>
        )}
        <div className="fm-emoji-row">
          {list.length === 0 ? <p className="fm-muted">No emoji found.</p> : list.map((e, i) => <button key={e + i} type="button" onClick={() => pick(e)}>{e}</button>)}
        </div>
      </div>
    </div>
  );
}
// yk-eof
