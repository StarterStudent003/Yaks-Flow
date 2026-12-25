import { useMemo, useState } from 'react';
import { Hash, Megaphone, Lock, Plus, Search, Settings2 } from 'lucide-react';
import Avatar from './Avatar';
import { useForum } from './store';
import type { FChannel } from './types';

const snippetOf = (c: FChannel): string => {
  if (!c.last) return 'No messages yet';
  const k = c.last.kind;
  return c.last.snippet !== '' ? c.last.snippet : k === 'image' ? '📷 Photo' : k === 'video' ? '🎬 Video' : k === 'audio' ? '🎤 Voice note' : k === 'poll' ? '📊 Poll' : k === 'event' ? '📅 Event' : k === 'file' ? '📎 File' : '';
};
const when = (iso: string): string => {
  const d = new Date(iso); const t = new Date();
  return d.toDateString() === t.toDateString() ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

export default function ChannelList({ onNew, onProfile, onAdmin }: { onNew: () => void; onProfile: () => void; onAdmin: () => void }) {
  const f = useForum();
  const [q, setQ] = useState<string>('');
  const staff = (f.me?.rank ?? 0) >= 1;
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return f.channels.filter((c) => !c.archived || staff).filter((c) => {
      if (t === '') return true;
      const nm = c.kind === 'dm' ? (f.byId(c.members.find((x) => x !== f.meId) ?? null)?.display_name ?? '') : c.name;
      return nm.toLowerCase().includes(t);
    });
  }, [f, q, staff]);
  const rooms = list.filter((c) => c.kind !== 'dm');
  const dms = list.filter((c) => c.kind === 'dm').sort((a, b) => (b.last?.created_at ?? '').localeCompare(a.last?.created_at ?? ''));
  const totalUnread = f.channels.reduce((s, c) => s + c.unread, 0);

  const row = (c: FChannel) => {
    const peer = c.kind === 'dm' ? f.byId(c.members.find((x) => x !== f.meId) ?? null) : undefined;
    const name = c.kind === 'dm' ? (peer?.display_name ?? 'Direct message') : c.name;
    return (
      <button key={c.id} type="button" className={'fm-ch' + (c.id === f.activeId ? ' is-on' : '') + (c.unread > 0 ? ' is-unread' : '')} onClick={() => f.open(c.id)} aria-current={c.id === f.activeId ? 'true' : undefined}>
        {c.kind === 'dm' ? <Avatar p={peer} size={46} online={peer ? f.online.has(peer.user_id) : false} /> : <span className="fm-chicon" aria-hidden="true">{(c.name ?? '').trim().charAt(0).toUpperCase() || '#'}</span>}
        <span className="fm-chtxt">
          <span className="fm-chrow"><b>{c.kind === 'announcement' && <Megaphone size={13} />}{c.kind === 'private' && <Lock size={13} />}{name}</b>{c.last && <time>{when(c.last.created_at)}</time>}</span>
          <span className="fm-chrow"><small>{snippetOf(c)}</small>
            {c.unread > 0 && <em className={c.mention_unread > 0 ? 'is-mention' : ''} aria-label={c.unread + ' unread'}>{c.mention_unread > 0 ? '@' : c.unread > 99 ? '99+' : c.unread}</em>}
          </span>
        </span>
      </button>
    );
  };

  return (
    <aside className="fm-side" aria-label="Channels">
      <div className="fm-sidehead">
        <button type="button" className="fm-me" onClick={onProfile} aria-label="Your profile">
          <Avatar p={f.me ?? undefined} size={42} online />
          <span><b>{f.me?.display_name ?? 'You'}</b><small>{f.me?.status_text !== '' && f.me?.status_text ? f.me.status_text : '@' + (f.me?.username ?? '')}</small></span>
        </button>
        {staff && <button type="button" className="fm-ic" onClick={onAdmin} aria-label="Admin tools"><Settings2 size={20} /></button>}
        <button type="button" className="fm-ic" onClick={onNew} aria-label="New channel or message"><Plus size={22} /></button>
      </div>
      <label className="fm-search"><Search size={16} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search channels" aria-label="Search channels" /></label>
      <div className="fm-chlist">
        <p className="fm-sec"><Hash size={13} /> Channels{totalUnread > 0 && <em>{totalUnread > 99 ? '99+' : totalUnread}</em>}</p>
        {rooms.length === 0 ? <p className="fm-muted">No channels.</p> : rooms.map(row)}
        <p className="fm-sec">Direct messages</p>
        {dms.length === 0 ? <p className="fm-muted">Open a member profile to start a private chat.</p> : dms.map(row)}
      </div>
    </aside>
  );
}
// yk-eof
