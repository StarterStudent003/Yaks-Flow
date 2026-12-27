import { useEffect, useRef, useState } from 'react';
import { Camera, Copy, LogOut, RefreshCw, ShieldCheck, UserMinus, UserPlus } from 'lucide-react';
import { api } from './backend';
import Avatar from './Avatar';
import ChatIcon from './ChatIcon';
import { useExtras } from './extras';
import { shrinkImage } from './media';
import Sheet from './Sheet';
import { useForum } from './store';
import type { FSubscriber } from './types';
import { signal } from '../notify';

/** Info panel for groups and channels: people, who is online, invite link, admin tools, leave. */
export default function ChatInfo({ onClose, onOpenMember }: { onClose: () => void; onOpenMember: (id: string) => void }) {
  const f = useForum();
  const x = useExtras();
  const c = f.active;
  const [name, setName] = useState<string>(c?.name ?? '');
  const [topic, setTopic] = useState<string>(c?.topic ?? '');
  const [icon, setIcon] = useState<string>(c?.icon ?? '');
  const [subs, setSubs] = useState<FSubscriber[] | null>(null);
  const [q, setQ] = useState<string>('');
  const [leave, setLeave] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const file = useRef<HTMLInputElement | null>(null);
  const isAdmin = c?.my_role === 'admin';
  const kind = c?.kind;
  const cid = c?.id ?? '';
  const count = c?.member_count;
  useEffect(() => {
    if (kind === 'channel' && isAdmin) void api.channelSubscribers(cid).then(setSubs).catch(() => setSubs([]));
  }, [kind, isAdmin, cid, count]);
  useEffect(() => { x.need(c?.members ?? []); }, [c?.members, x]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c || (c.kind !== 'group' && c.kind !== 'channel')) return null;
  const isGroup = c.kind === 'group';
  const people: { id: string; role: string }[] = isGroup
    ? c.members.map((id) => ({ id, role: (c.admins ?? []).includes(id) ? 'admin' : 'member' }))
    : (subs ? subs.map((s) => ({ id: s.user_id, role: s.role })) : (c.admins ?? []).map((id) => ({ id, role: 'admin' })));
  const sorted = [...people].sort((a, b) => Number(b.role === 'admin') - Number(a.role === 'admin') || Number(f.online.has(b.id)) - Number(f.online.has(a.id)));
  const online = people.filter((p) => f.online.has(p.id)).length;
  const run = async (fn: () => Promise<unknown>, msg?: string) => { const r = await f.act(() => fn().then(() => true), msg); if (r) await f.refreshChannels(); return r; };
  const link = c.invite_code ? window.location.origin + '/dashboard/forum?join=' + c.invite_code : '';
  const pickPhoto = async (fl: File | undefined) => {
    if (!fl) return;
    setBusy(true);
    try { const r = await shrinkImage(fl, 512, true); const path = await api.uploadAvatar(r.blob); await run(() => api.chatEdit(c.id, name.trim() || c.name, topic.trim(), icon.trim(), path), 'Photo saved'); }
    catch (e) { signal('warning', e instanceof Error ? e.message : 'The photo could not be used.', '', 'red'); } finally { setBusy(false); }
  };
  const candidates = f.members.filter((m) => !m.banned && !c.members.includes(m.user_id) && q.trim().length >= 1 && (m.display_name.toLowerCase().includes(q.toLowerCase()) || m.username.includes(q.toLowerCase()))).slice(0, 8);
  return (
    <Sheet title={isGroup ? 'Group info' : 'Channel info'} onClose={onClose}>
      <div className="fm-prev">
        <ChatIcon c={c} size={96} />
        <b>{c.name}</b>
        <small>{isGroup ? (c.member_count ?? 0) + ' members' + (online > 0 ? ' · ' + online + ' online' : '') : (c.member_count ?? 0) + ' subscribers'}</small>
        {c.topic !== '' && <p>{c.topic}</p>}
      </div>
      {isAdmin && (
        <>
          <p className="fm-sec">Edit</p>
          <div className="yk-seg" role="group"><button type="button" onClick={() => file.current?.click()} disabled={busy}><Camera size={15} /> {c.photo ? 'Change photo' : 'Add photo'}</button></div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
          <label className="fm-lab">Name<input className="yk-in" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} /></label>
          <label className="fm-lab">About<input className="yk-in" value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} /></label>
          <label className="fm-lab">Emoji<input className="yk-in" value={icon} maxLength={4} onChange={(e) => setIcon(e.target.value)} /></label>
          <button type="button" className="yk-btn" disabled={busy || name.trim() === ''} onClick={() => void run(() => api.chatEdit(c.id, name.trim(), topic.trim(), icon.trim(), null), 'Saved')}>Save</button>
        </>
      )}
      {isGroup && isAdmin && link !== '' && (
        <>
          <p className="fm-sec">Invite link</p>
          <div className="fm-invite"><code>{link}</code>
            <button type="button" className="fm-ic" aria-label="Copy invite link" onClick={() => { void navigator.clipboard?.writeText(link).then(() => signal('tick', 'Link copied', '', 'silver')).catch(() => signal('warning', 'Could not copy.', '', 'red')); }}><Copy size={18} /></button>
            <button type="button" className="fm-ic" aria-label="Make a new link (the old one stops working)" onClick={() => void run(() => api.rotateInvite(c.id), 'New link made. The old one no longer works.')}><RefreshCw size={18} /></button>
          </div>
          <p className="fm-muted">Anyone with the link who is signed in to the Forum can join.</p>
        </>
      )}
      {isGroup && isAdmin && (
        <>
          <p className="fm-sec">Add people</p>
          <input className="yk-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a member" aria-label="Find a member to add" />
          <div className="fm-people">{candidates.map((m) => (
            <button key={m.user_id} type="button" onClick={() => void run(() => api.chatMember(c.id, m.user_id, true), m.display_name + ' added')}><Avatar p={m} size={36} online={f.online.has(m.user_id)} /><span><b>{m.display_name}</b><small>@{m.username}</small></span><UserPlus size={17} /></button>
          ))}</div>
        </>
      )}
      <p className="fm-sec">{isGroup ? 'Members' : isAdmin ? 'Subscribers' : 'Admins'}{online > 0 ? ' · ' + online + ' online' : ''}</p>
      <div className="fm-people">{sorted.slice(0, 120).map((p) => {
        const m = f.byId(p.id);
        const you = p.id === f.meId;
        return (
          <div key={p.id} className="fm-prow">
            <button type="button" className="fm-prowmain" onClick={() => onOpenMember(p.id)}><Avatar p={m} size={38} online={f.online.has(p.id)} />
              <span><b>{m?.display_name ?? 'Member'}{you && ' (you)'}{p.role === 'admin' && <em className="fm-role r2">Admin</em>}</b><small>{f.online.has(p.id) ? 'Online' : lastOf(x.seen[p.id])}</small></span></button>
            {isAdmin && !you && (
              <>
                <button type="button" className="fm-ic" aria-label={p.role === 'admin' ? 'Remove as admin' : 'Make admin'} onClick={() => void run(() => api.chatAdminSet(c.id, p.id, p.role !== 'admin'), p.role === 'admin' ? 'Admin removed' : 'Made admin')}><ShieldCheck size={17} /></button>
                <button type="button" className="fm-ic" aria-label="Remove from this chat" onClick={() => void run(() => api.chatMember(c.id, p.id, false), 'Removed')}><UserMinus size={17} /></button>
              </>
            )}
          </div>
        );
      })}</div>
      {!leave
        ? <button type="button" className="yk-ghost fm-leave" onClick={() => setLeave(true)}><LogOut size={16} /> {isGroup ? 'Leave group' : 'Unsubscribe'}</button>
        : <div className="fm-leaveask"><p>{isGroup ? 'Leave this group?' : 'Unsubscribe from this channel?'}</p>
            <button type="button" className="yk-ghost" onClick={() => setLeave(false)}>Stay</button>
            <button type="button" className="yk-btn" onClick={() => void (async () => { const ok = await f.act(() => api.chatLeave(c.id).then(() => true)); if (ok) { await f.refreshChannels(); f.close(); onClose(); } })()}>{isGroup ? 'Leave' : 'Unsubscribe'}</button></div>}
    </Sheet>
  );
}
function lastOf(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso); const t = new Date();
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === t.toDateString() ? 'last seen today at ' + hm : 'last seen ' + d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
// yk-eof
