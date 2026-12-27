import { useMemo, useState } from 'react';
import { Compass, Lock, Megaphone, Plus, Search, Settings2 } from 'lucide-react';
import Avatar from './Avatar';
import ChatIcon from './ChatIcon';
import { StatusStrip } from './status';
import { useForum } from './store';
import type { FChannel } from './types';

const snippetOf = (c: FChannel): string => {
  if (!c.last) return c.kind === 'channel' ? 'No posts yet' : 'No messages yet';
  const k = c.last.kind;
  return c.last.snippet !== '' ? c.last.snippet : k === 'image' ? '📷 Photo' : k === 'video' ? '🎬 Video' : k === 'audio' ? '🎤 Voice note' : k === 'poll' ? '📊 Poll' : k === 'event' ? '📅 Event' : k === 'file' ? '📎 File' : '';
};
const when = (iso: string): string => {
  const d = new Date(iso); const t = new Date();
  return d.toDateString() === t.toDateString() ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};
const byRecent = (a: FChannel, b: FChannel): number => (b.last?.created_at ?? '').localeCompare(a.last?.created_at ?? '');
type Chip = 'all' | 'unread' | 'groups' | 'channels' | 'dms';

interface Props { onNew: () => void; onProfile: () => void; onAdmin: () => void; onDiscover: () => void; onStatus: (userId: string) => void; onNewStatus: () => void; }

export default function ChannelList({ onNew, onProfile, onAdmin, onDiscover, onStatus, onNewStatus }: Props) {
  const f = useForum();
  const [q, setQ] = useState<string>('');
  const [chip, setChip] = useState<Chip>('all');
  const staff = (f.me?.rank ?? 0) >= 1;
  const nameOf = (c: FChannel): string => (c.kind === 'dm' ? (f.byId(c.members.find((x) => x !== f.meId) ?? null)?.display_name ?? 'Direct message') : c.name);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return f.channels.filter((c) => !c.archived || staff).filter((c) => (t === '' ? true : nameOf(c).toLowerCase().includes(t)))
      .filter((c) => chip === 'all' ? true : chip === 'unread' ? c.unread > 0 : chip === 'groups' ? c.kind === 'group' : chip === 'channels' ? (c.kind === 'channel' || c.kind === 'announcement') : c.kind === 'dm');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.channels, f.members, q, staff, chip]);
  const groups = list.filter((c) => c.kind === 'group').sort(byRecent);
  const chans = list.filter((c) => c.kind === 'channel').sort(byRecent);
  const rooms = list.filter((c) => c.kind === 'public' || c.kind === 'announcement' || c.kind === 'private');
  const dms = list.filter((c) => c.kind === 'dm').sort(byRecent);
  const totalUnread = f.channels.reduce((s, c) => s + c.unread, 0);

  const row = (c: FChannel) => {
    const peer = c.kind === 'dm' ? f.byId(c.members.find((x) => x !== f.meId) ?? null) : undefined;
    const name = nameOf(c);
    const who = c.kind === 'group' && c.last && c.last.user_id && c.last.user_id !== f.meId ? ((f.byId(c.last.user_id)?.display_name ?? '').split(' ')[0] + ': ') : c.kind === 'group' && c.last && c.last.user_id === f.meId ? 'You: ' : '';
    return (
      <button key={c.id} type="button" className={'fm-ch' + (c.id === f.activeId ? ' is-on' : '') + (c.unread > 0 ? ' is-unread' : '')} onClick={() => f.open(c.id)} aria-current={c.id === f.activeId ? 'true' : undefined}>
        {c.kind === 'dm' ? <Avatar p={peer} size={46} online={peer ? f.online.has(peer.user_id) : false} />
          : (c.kind === 'group' || c.kind === 'channel') ? <ChatIcon c={c} size={46} />
          : <span className="fm-chicon" aria-hidden="true">{(c.name ?? '').trim().charAt(0).toUpperCase() || '#'}</span>}
        <span className="fm-chtxt">
          <span className="fm-chrow"><b>{(c.kind === 'announcement' || c.kind === 'channel') && <Megaphone size={13} />}{c.kind === 'private' && <Lock size={13} />}{name}</b>{c.last && <time>{when(c.last.created_at)}</time>}</span>
          <span className="fm-chrow"><small>{who}{snippetOf(c)}</small>
            {c.unread > 0 && <em className={c.mention_unread > 0 ? 'is-mention' : ''} aria-label={c.unread + ' unread'}>{c.mention_unread > 0 ? '@' : c.unread > 99 ? '99+' : c.unread}</em>}
          </span>
        </span>
      </button>
    );
  };
  const section = (title: string, items: FChannel[], hint: string) => (items.length === 0 && chip !== 'all' ? null : (
    <>
      <p className="fm-sec">{title}</p>
      {items.length === 0 ? <p className="fm-muted">{hint}</p> : items.map(row)}
    </>
  ));
  const chips: { k: Chip; label: string }[] = [{ k: 'all', label: 'All' }, { k: 'unread', label: 'Unread' + (totalUnread > 0 ? ' ' + (totalUnread > 99 ? '99+' : totalUnread) : '') }, { k: 'groups', label: 'Groups' }, { k: 'channels', label: 'Channels' }, { k: 'dms', label: 'Chats' }];

  return (
    <aside className="fm-side" aria-label="Chats">
      <div className="fm-sidehead">
        <button type="button" className="fm-me" onClick={onProfile} aria-label="Your profile">
          <Avatar p={f.me ?? undefined} size={42} online />
          <span><b>{f.me?.display_name ?? 'You'}</b><small>{f.me?.status_text !== '' && f.me?.status_text ? f.me.status_text : '@' + (f.me?.username ?? '')}</small></span>
        </button>
        {staff && <button type="button" className="fm-ic" onClick={onAdmin} aria-label="Admin tools"><Settings2 size={20} /></button>}
        <button type="button" className="fm-ic" onClick={onDiscover} aria-label="Find channels or join a group"><Compass size={21} /></button>
        <button type="button" className="fm-ic" onClick={onNew} aria-label="New chat, group or channel"><Plus size={22} /></button>
      </div>
      <StatusStrip onOpen={onStatus} onNew={onNewStatus} />
      <label className="fm-search"><Search size={16} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" aria-label="Search chats" /></label>
      <div className="fm-chips" role="group" aria-label="Filter chats">{chips.map((c) => <button key={c.k} type="button" className={chip === c.k ? 'is-on' : ''} onClick={() => setChip(c.k)}>{c.label}</button>)}</div>
      <div className="fm-chlist">
        {list.length === 0 && <p className="fm-muted">{chip === 'unread' ? 'Nothing unread.' : 'No chats here yet.'}</p>}
        {(chip === 'all' || chip === 'groups') && section('Groups', groups, 'Press + to start a group.')}
        {(chip === 'all' || chip === 'channels') && section('Channels', chans, 'Press the compass to find channels.')}
        {(chip === 'all' || chip === 'channels' || chip === 'unread') && rooms.length > 0 && <><p className="fm-sec">Rooms</p>{rooms.map(row)}</>}
        {(chip === 'all' || chip === 'dms') && section('Chats', dms, 'Open a member profile to start a private chat.')}
        {chip === 'unread' && (<>{[...groups, ...chans, ...dms].map(row)}</>)}
      </div>
    </aside>
  );
}
// yk-eof
