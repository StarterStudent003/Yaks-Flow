import type { ReactElement } from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ChevronLeft, Copy, Flag, Info, Pencil, Pin, PinOff, MessageCircle, Reply, Search, Trash2, Users, X } from 'lucide-react';
import { api } from './backend';
import Avatar from './Avatar';
import ChatIcon from './ChatIcon';
import Composer from './Composer';
import { ViewCount, lastSeenText, useExtras } from './extras';
import MessageItem from './MessageItem';
import { QUICK_REACTIONS } from './emoji';
import { useForum } from './store';
import type { FAttachment, FMessage } from './types';
import { signal } from '../notify';

const dayKey = (iso: string): string => new Date(iso).toDateString();
function dayLabel(iso: string): string {
  const d = new Date(iso); const t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === t.getFullYear() ? undefined : 'numeric' });
}

interface Props { onBack: () => void; onMembers: () => void; onInfo: () => void; onSearch: () => void; onProfile: (id: string) => void; onPoll: () => void; onEvent: () => void; onReport: (m: FMessage) => void; }

export default function ChatView(p: Props) {
  const f = useForum();
  const x = useExtras();
  const { active, messages, me } = f;
  const box = useRef<HTMLDivElement | null>(null);
  const stick = useRef<boolean>(true);
  const lastId = useRef<string>('');
  const [away, setAway] = useState<number>(0);
  const [far, setFar] = useState<boolean>(false);
  const [replyTo, setReplyTo] = useState<FMessage | null>(null);
  const [editing, setEditing] = useState<FMessage | null>(null);
  const [menu, setMenu] = useState<{ m: FMessage; x: number; y: number; more: boolean } | null>(null);
  const [light, setLight] = useState<{ a: FAttachment; url: string } | null>(null);
  const rank = me?.rank ?? 0;
  const isStaff = rank >= 1;

  useEffect(() => { setReplyTo(null); setEditing(null); setMenu(null); setAway(0); stick.current = true; lastId.current = ''; }, [f.activeId]);

  const byName = useMemo(() => new Map(f.members.map((m) => [m.username.toLowerCase(), m] as const)), [f.members]);
  const toBottom = useCallback((smooth: boolean) => { const b = box.current; if (b) b.scrollTo({ top: b.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); }, []);

  useLayoutEffect(() => {
    const b = box.current; if (!b || messages.length === 0) return;
    const tail = messages[messages.length - 1];
    if (lastId.current === '') { toBottom(false); lastId.current = tail.id; return; }
    if (tail.id !== lastId.current) {
      const mineNew = tail.user_id === f.meId;
      if (stick.current || mineNew) toBottom(!mineNew); else setAway((n) => n + 1);
      lastId.current = tail.id;
    }
  }, [messages, f.meId, toBottom]);

  // keep position when older messages are added at the top
  const prevH = useRef<number>(0);
  const firstId = useRef<string>('');
  useLayoutEffect(() => {
    const b = box.current; if (!b) return;
    const first = messages[0]?.id ?? '';
    if (firstId.current !== '' && first !== firstId.current && lastId.current !== '') b.scrollTop += b.scrollHeight - prevH.current;
    firstId.current = first; prevH.current = b.scrollHeight;
  });
  useEffect(() => {
    if (f.flashId === '') return;
    document.getElementById('m-' + f.flashId)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [f.flashId]);

  const onScroll = () => {
    const b = box.current; if (!b) return;
    const gap = b.scrollHeight - b.scrollTop - b.clientHeight;
    stick.current = gap < 90;
    setFar(gap > 240);
    if (stick.current) setAway(0);
    if (b.scrollTop < 120 && f.hasMore && !f.loadingMore) void f.loadOlder();
  };

  const canPost = !!active && !active.archived && (active.kind === 'channel' ? active.can_post === true : (active.kind !== 'announcement' || isStaff)) && !(me?.muted_until && Date.parse(me.muted_until) > Date.now());
  const why = !active ? '' : active.archived ? 'This channel is archived.' : active.kind === 'channel' ? 'Only the admins of this channel can post.' : active.kind === 'announcement' && !isStaff ? 'Only admins and moderators can post here.' : 'You are muted. You can read but not post.';

  const react = useCallback(async (m: FMessage, e: string) => { const r = await f.act(() => api.react(m.id, e)); if (r) f.patch(r); }, [f]);
  const openMenu = useCallback((m: FMessage, at: { x: number; y: number }) => setMenu({ m, x: at.x, y: at.y, more: false }), []);
  const jump = useCallback((id: string) => { const m = f.messages.find((x) => x.id === id); if (m) void f.jumpTo(m); else void api.message(id).then((x) => { if (x) void f.jumpTo(x); }); }, [f]);
  const openMedia = useCallback((a: FAttachment, url: string) => setLight({ a, url }), []);

  // WhatsApp-style ticks. Sent: saved on the server. Delivered: the other person is online (or has read). Read: they have opened the chat after it was sent.
  const peers = active ? (active.kind === 'dm' ? active.members.filter((x) => x !== f.meId) : active.members.filter((x) => x !== f.meId)) : [];
  const receiptOf = (m: FMessage): 'sent' | 'delivered' | 'read' => {
    const ts = Date.parse(m.created_at);
    const readers = Object.entries(f.reads).filter(([, at]) => Date.parse(at) >= ts).length;
    const total = peers.length > 0 ? peers.length : Object.keys(f.reads).length;
    if (total > 0 && readers >= total) return 'read';
    if (readers > 0) return 'delivered';
    if (active?.kind === 'dm' && peers.some((x) => f.online.has(x))) return 'delivered';
    return 'sent';
  };
  const dmPeerId = active?.kind === 'dm' ? (active.members.find((y) => y !== f.meId) ?? '') : '';
  useEffect(() => { if (dmPeerId !== '') x.need([dmPeerId]); }, [dmPeerId, f.online, x]); // eslint-disable-line react-hooks/exhaustive-deps
  const chanId = active?.kind === 'channel' ? active.id : '';
  const tailId = messages.length > 0 ? messages[messages.length - 1].id : '';
  useEffect(() => {
    if (chanId === '' || messages.length === 0) return;
    const ids = messages.filter((y) => !y.temp).slice(-40).map((y) => y.id);
    const t = window.setTimeout(() => x.loadViews(chanId, ids, true), 600);
    return () => window.clearTimeout(t);
  }, [chanId, tailId]); // eslint-disable-line react-hooks/exhaustive-deps
  const items: ReactElement[] = [];
  let divided = f.initialUnread === 0;
  const firstUnread = f.initialUnread > 0 ? messages.length - f.initialUnread : -1;
  messages.forEach((m, i) => {
    const prev = messages[i - 1]; const next = messages[i + 1];
    if (!prev || dayKey(prev.created_at) !== dayKey(m.created_at)) items.push(<div key={'d' + m.id} className="fm-day"><span>{dayLabel(m.created_at)}</span></div>);
    if (!divided && i === firstUnread && m.user_id !== f.meId) { divided = true; items.push(<div key="newdiv" className="fm-new"><span>New messages</span></div>); }
    const group = (a: FMessage | undefined) => !!a && a.kind !== 'system' && a.user_id === m.user_id && dayKey(a.created_at) === dayKey(m.created_at) && Math.abs(Date.parse(a.created_at) - Date.parse(m.created_at)) < 5 * 60000;
    const first = !group(prev); const last = !group(next);
    items.push(
      <MessageItem key={m.temp ?? m.id} m={m} author={f.byId(m.user_id)} me={f.meId} meName={(me?.username ?? '').toLowerCase()} byName={byName} byId={f.byId}
        first={first} last={last} showName={first && active?.kind !== 'dm' && active?.kind !== 'channel'} flash={f.flashId === m.id} canMod={isStaff}
        onMenu={openMenu} onReact={(x, e) => void react(x, e)} onOpenMedia={openMedia} onJump={jump} onProfile={p.onProfile}
        onChange={f.patch} onRetry={f.retry} onDiscard={f.discard} receipt={m.user_id === f.meId ? receiptOf(m) : 'sent'}
        onReply={(x) => { if (canPost) { setReplyTo(x); setEditing(null); } }} />);
    if (active?.kind === 'channel' && !m.deleted_at && !m.temp && (x.views[m.id] ?? 0) > 0) items.push(<div key={'v' + m.id} className="fm-viewrow"><ViewCount n={x.views[m.id] ?? 0} /></div>);
  });

  if (!active) return <div className="fm-empty"><Users size={34} /><b>Pick a channel</b><span>Choose a channel on the left to start talking.</span></div>;
  const dmPeer = active.kind === 'dm' ? f.byId(active.members.find((x) => x !== f.meId) ?? null) : undefined;
  const title = active.kind === 'dm' ? (dmPeer?.display_name ?? 'Direct message') : active.name;
  const sub = f.typingNames.length > 0 ? (f.typingNames.slice(0, 2).join(', ') + (f.typingNames.length > 1 ? ' are' : ' is') + ' typing…')
    : active.kind === 'dm' ? (dmPeer ? (lastSeenText(x.seen[dmPeer.user_id], f.online.has(dmPeer.user_id)) || (dmPeer.status_text ?? '')) : '')
    : active.kind === 'group' ? (active.member_count ?? active.members.length) + ' members' + (active.members.filter((y) => f.online.has(y)).length > 0 ? ' · ' + active.members.filter((y) => f.online.has(y)).length + ' online' : '')
    : active.kind === 'channel' ? (active.member_count ?? 0) + ' subscribers' : active.topic;

  const m = menu?.m;
  const mine = !!m && m.user_id === f.meId;
  const canEdit = !!m && mine && !m.deleted_at && m.kind !== 'poll' && m.kind !== 'event' && m.kind !== 'system';
  const canDelete = !!m && !m.deleted_at && (mine || (isStaff && (f.byId(m.user_id)?.rank ?? 0) < rank));

  return (
    <section className="fm-chat" aria-label={'Channel ' + title}>
      <header className="fm-head">
        <button type="button" className="fm-ic fm-back" onClick={p.onBack} aria-label="Back to channels"><ChevronLeft size={22} /></button>
        <button type="button" className="fm-title" onClick={p.onInfo}>
          {active.kind === 'dm' ? <Avatar p={dmPeer} size={40} online={dmPeer ? f.online.has(dmPeer.user_id) : false} /> : (active.kind === 'group' || active.kind === 'channel') ? <ChatIcon c={active} size={40} /> : <span className="fm-chicon" aria-hidden="true">{active.icon}</span>}
          <span><b>{title}</b><small className={f.typingNames.length > 0 ? 'is-typing' : ''}>{sub}</small></span>
        </button>
        <button type="button" className="fm-ic" onClick={p.onSearch} aria-label="Search messages"><Search size={20} /></button>
        <button type="button" className="fm-ic" onClick={p.onMembers} aria-label="Members"><Users size={20} /></button>
        <button type="button" className="fm-ic fm-hide-s" onClick={p.onInfo} aria-label="Channel info"><Info size={20} /></button>
      </header>
      {f.pinned.length > 0 && (
        <button type="button" className="fm-pinbar" onClick={() => void f.jumpTo(f.pinned[f.pinned.length - 1])}>
          <Pin size={14} /><span><b>Pinned{f.pinned.length > 1 ? ' · ' + f.pinned.length : ''}</b>{f.pinned[f.pinned.length - 1].body.slice(0, 90) || 'Attachment'}</span>
        </button>
      )}
      <div className="fm-body">
      <div className="fm-scroll" ref={box} onScroll={onScroll} role="log" aria-live="polite" aria-relevant="additions">
        {f.loadingMore && <div className="fm-loadmore">Loading earlier messages…</div>}
        {!f.hasMore && messages.length > 0 && <div className="fm-start">This is the start of {active.kind === 'dm' ? 'your conversation' : '#' + active.name}.</div>}
        {messages.length === 0 && <div className="fm-empty is-in"><MessageCircle size={30} /><b>No messages yet</b><span>{canPost ? 'Say hello. Be the first.' : 'Nothing here yet.'}</span></div>}
        {items}
      </div>
      {away > 0 || far ? (
        <button type="button" className="fm-fab" onClick={() => { toBottom(true); setAway(0); }} aria-label="Jump to latest">{away > 0 && <b>{away}</b>}<ArrowDown size={20} /></button>
      ) : null}
      </div>
      <Composer canPost={canPost} why={why} isStaff={isStaff} replyTo={replyTo} onClearReply={() => setReplyTo(null)} editing={editing} onDoneEdit={() => setEditing(null)} onPoll={p.onPoll} onEvent={p.onEvent} />

      {menu && m && (
        <>
          <div className="fm-scrim" onClick={() => setMenu(null)} />
          <div className="fm-menu" role="menu" style={{ left: Math.max(8, Math.min(menu.x, window.innerWidth - 268)), top: Math.max(8, Math.min(menu.y, window.innerHeight - 330)) }}>
            {(
              <>
                <div className="fm-quick">
                  {QUICK_REACTIONS.map((e) => <button key={e} type="button" onClick={() => { setMenu(null); void react(m, e); }} aria-label={'React ' + e}>{e}</button>)}
                </div>
                {!m.deleted_at && <button type="button" role="menuitem" onClick={() => { setReplyTo(m); setEditing(null); setMenu(null); }}><Reply size={17} /> Reply</button>}
                {m.body !== '' && <button type="button" role="menuitem" onClick={() => { void navigator.clipboard?.writeText(m.body).then(() => signal('tick', 'Copied', '', 'silver')).catch(() => signal('warning', 'Could not copy.', '', 'red')); setMenu(null); }}><Copy size={17} /> Copy text</button>}
                {canEdit && <button type="button" role="menuitem" onClick={() => { setEditing(m); setReplyTo(null); setMenu(null); }}><Pencil size={17} /> Edit</button>}
                {isStaff && !m.deleted_at && <button type="button" role="menuitem" onClick={() => { setMenu(null); void f.act(() => api.pin(m.id, m.pinned_at === null)).then((r) => { if (r) f.patch(r); }); }}>{m.pinned_at ? <><PinOff size={17} /> Unpin</> : <><Pin size={17} /> Pin</>}</button>}
                {!mine && !m.deleted_at && <button type="button" role="menuitem" onClick={() => { setMenu(null); p.onReport(m); }}><Flag size={17} /> Report</button>}
                {canDelete && <button type="button" role="menuitem" className="is-danger" onClick={() => { setMenu(null); void f.act(async () => { await api.remove(m.id); return api.message(m.id); }).then((r) => { if (r) f.patch(r); }); }}><Trash2 size={17} /> Delete</button>}
              </>
            )}
          </div>
        </>
      )}
      {light && (
        <div className="fm-light" role="dialog" aria-label="Photo" onClick={() => setLight(null)}>
          <button type="button" className="fm-x" onClick={() => setLight(null)} aria-label="Close"><X size={22} /></button>
          <img src={light.url} alt={light.a.name} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </section>
  );
}
// yk-eof
