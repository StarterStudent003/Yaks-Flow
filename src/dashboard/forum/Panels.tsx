import { useEffect, useRef, useState } from 'react';
import { Ban, Camera, MessageCircle, Search, ShieldCheck, VolumeX } from 'lucide-react';
import { api } from './backend';
import Avatar, { ACCENTS } from './Avatar';
import EmojiPicker from './EmojiPicker';
import { AVATAR_EMOJI } from './emoji';
import { shrinkImage } from './media';
import Sheet from './Sheet';
import { useForum } from './store';
import type { FAudit, FMessage, FProfile, FReport } from './types';
import { signal } from '../notify';

const roleName = (r: number): string => (r === 3 ? 'Owner' : r === 2 ? 'Admin' : r === 1 ? 'Moderator' : 'Member');

export function ProfileEditor({ onClose }: { onClose: () => void }) {
  const f = useForum();
  const me = f.me as FProfile;
  const [display, setDisplay] = useState<string>(me.display_name);
  const [username, setUsername] = useState<string>(me.username);
  const [kind, setKind] = useState<FProfile['avatar_kind']>(me.avatar_kind);
  const [value, setValue] = useState<string>(me.avatar_value);
  const [accent, setAccent] = useState<string>(me.accent);
  const [bio, setBio] = useState<string>(me.bio);
  const [status, setStatus] = useState<string>(me.status_text);
  const [more, setMore] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const file = useRef<HTMLInputElement | null>(null);
  const preview = { display_name: display || '?', avatar_kind: kind, avatar_value: value, accent };
  const un = username.trim().toLowerCase();
  const okUn = /^[a-z0-9_]{3,24}$/.test(un);

  const pickPhoto = async (fl: File | undefined) => {
    if (!fl) return;
    setBusy(true);
    try { const r = await shrinkImage(fl, 384, true); const path = await api.uploadAvatar(r.blob); setKind('upload'); setValue(path); }
    catch (e) { signal('warning', e instanceof Error ? e.message : 'The photo could not be used.', '', 'red'); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true);
    const p = await f.act(() => api.saveProfile({ display: display.trim(), username: un, avatarKind: kind, avatarValue: value, accent, bio: bio.trim(), status: status.trim() }), 'Profile saved');
    setBusy(false);
    if (p) { f.saveMe(p); onClose(); }
  };
  return (
    <Sheet title="Your profile" onClose={onClose}>
      <div className="fm-prev"><Avatar p={preview} size={104} /><b>{display || 'Your name'}</b><small>@{un || 'username'}</small></div>
      <p className="fm-sec">Picture</p>
      <div className="yk-seg" role="group" aria-label="Picture type">
        <button type="button" className={kind === 'initials' ? 'is-on' : ''} onClick={() => { setKind('initials'); setValue(''); }}>Letters</button>
        <button type="button" className={kind === 'emoji' ? 'is-on' : ''} onClick={() => { setKind('emoji'); if (value === '' || kind !== 'emoji') setValue(AVATAR_EMOJI[0]); }}>Emoji</button>
        <button type="button" className={kind === 'upload' ? 'is-on' : ''} onClick={() => file.current?.click()}><Camera size={15} /> Photo</button>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
      {kind === 'emoji' && (
        <>
          <div className="fm-avgrid">{AVATAR_EMOJI.map((e) => <button key={e} type="button" className={value === e ? 'is-on' : ''} onClick={() => setValue(e)} aria-label={'Use ' + e}>{e}</button>)}
            <button type="button" onClick={() => setMore((x) => !x)} aria-label="More emoji">＋</button></div>
          {more && <EmojiPicker onPick={(e) => { setValue(e); setMore(false); }} onClose={() => setMore(false)} />}
        </>
      )}
      <p className="fm-sec">Colour ring</p>
      <div className="fm-accents">{ACCENTS.map((c) => <button key={c} type="button" style={{ background: c }} className={accent === c ? 'is-on' : ''} onClick={() => setAccent(c)} aria-label={'Colour ' + c} aria-pressed={accent === c} />)}</div>
      <label className="fm-lab">Display name<input className="yk-in" value={display} maxLength={40} onChange={(e) => setDisplay(e.target.value)} /></label>
      <label className="fm-lab">Username<input className="yk-in" value={username} maxLength={24} onChange={(e) => setUsername(e.target.value)} aria-invalid={!okUn} /><small className="fm-muted">3 to 24 letters, numbers or _. Used for @mentions.</small></label>
      <label className="fm-lab">Status<input className="yk-in" value={status} maxLength={80} onChange={(e) => setStatus(e.target.value)} placeholder="Watching gold" /></label>
      <label className="fm-lab">About you<textarea className="yk-in" value={bio} maxLength={300} onChange={(e) => setBio(e.target.value)} /></label>
      <button type="button" className="yk-btn" disabled={busy || display.trim() === '' || !okUn} onClick={() => void save()}>Save profile</button>
    </Sheet>
  );
}

export function MemberCard({ id, onClose }: { id: string; onClose: () => void }) {
  const f = useForum();
  const p = f.byId(id);
  const myRank = f.me?.rank ?? 0;
  const [reason, setReason] = useState<string>('');
  const [mins, setMins] = useState<number>(60);
  if (!p) return <Sheet title="Member" onClose={onClose}><p className="fm-muted">This member is no longer here.</p></Sheet>;
  const isMe = p.user_id === f.meId;
  const canMod = myRank >= 1 && !isMe && p.rank < myRank;
  const run = async (fn: () => Promise<unknown>, msg: string) => { const r = await f.act(() => fn().then(() => true), msg); if (r) { await f.refreshMembers(); } };
  const mutedNow = p.muted_until !== null && Date.parse(p.muted_until) > Date.now();
  return (
    <Sheet title="Member" onClose={onClose}>
      <div className="fm-prev"><Avatar p={p} size={104} online={f.online.has(p.user_id)} /><b>{p.display_name}</b><small>@{p.username} · {roleName(p.rank)}</small>
        {p.status_text !== '' && <em>{p.status_text}</em>}{p.bio !== '' && <p>{p.bio}</p>}<small className="fm-muted">Joined {new Date(p.created_at).toLocaleDateString([], { month: 'long', year: 'numeric' })}</small></div>
      {!isMe && <button type="button" className="yk-btn" onClick={() => { onClose(); void f.openDm(p.user_id); }}><MessageCircle size={17} /> Send a private message</button>}
      {canMod && (
        <>
          <p className="fm-sec"><ShieldCheck size={13} /> Moderation</p>
          <input className="yk-in" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Reason (kept in the audit log)" aria-label="Reason" />
          <div className="fm-actions">
            {mutedNow
              ? <button type="button" className="yk-ghost" onClick={() => void run(() => api.lift(p.user_id, 'mute'), 'Mute lifted')}><VolumeX size={16} /> Unmute</button>
              : <><select className="yk-in" value={mins} onChange={(e) => setMins(Number(e.target.value))} aria-label="Mute length"><option value={10}>10 minutes</option><option value={60}>1 hour</option><option value={1440}>1 day</option><option value={10080}>1 week</option></select>
                <button type="button" className="yk-ghost" onClick={() => void run(() => api.sanction(p.user_id, 'mute', mins, reason), 'Member muted')}><VolumeX size={16} /> Mute</button></>}
            {p.banned
              ? <button type="button" className="yk-ghost" onClick={() => void run(() => api.lift(p.user_id, 'ban'), 'Ban lifted')}>Lift ban</button>
              : <button type="button" className="yk-ghost is-danger" onClick={() => { if (window.confirm('Ban ' + p.display_name + ' from the forum?')) void run(() => api.sanction(p.user_id, 'ban', null, reason), 'Member banned'); }}><Ban size={16} /> Ban</button>}
          </div>
        </>
      )}
      {myRank >= 3 && !isMe && (
        <>
          <p className="fm-sec">Role</p>
          <div className="yk-seg" role="group" aria-label="Role">
            {(['member', 'moderator', 'admin'] as const).map((r) => <button key={r} type="button" className={roleName(p.rank).toLowerCase() === r ? 'is-on' : ''} onClick={() => void run(() => api.setRole(p.user_id, r), 'Role changed')}>{r === 'member' ? 'Member' : r === 'moderator' ? 'Moderator' : 'Admin'}</button>)}
          </div>
          <small className="fm-muted">Admins can mute, ban, pin, and manage channels. Moderators can mute, pin and delete.</small>
        </>
      )}
    </Sheet>
  );
}

export function MembersPanel({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const f = useForum();
  const [q, setQ] = useState<string>('');
  const list = f.members.filter((m) => !m.banned && (q === '' || m.display_name.toLowerCase().includes(q.toLowerCase()) || m.username.includes(q.toLowerCase())))
    .sort((a, b) => Number(f.online.has(b.user_id)) - Number(f.online.has(a.user_id)) || b.rank - a.rank || a.display_name.localeCompare(b.display_name));
  const on = list.filter((m) => f.online.has(m.user_id)).length;
  return (
    <Sheet title={'Members · ' + on + ' online'} onClose={onClose}>
      <input className="yk-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a member" aria-label="Find a member" />
      <div className="fm-people">{list.map((m) => (
        <button key={m.user_id} type="button" onClick={() => onOpen(m.user_id)}><Avatar p={m} size={44} online={f.online.has(m.user_id)} /><span><b>{m.display_name}{m.rank > 0 && <em className={'fm-role r' + m.rank}>{roleName(m.rank)}</em>}</b><small>{m.status_text !== '' ? m.status_text : '@' + m.username}</small></span></button>
      ))}</div>
    </Sheet>
  );
}

export function ChannelInfo({ onClose }: { onClose: () => void }) {
  const f = useForum();
  const c = f.active;
  const admin = (f.me?.rank ?? 0) >= 2;
  const [name, setName] = useState<string>(c?.name ?? '');
  const [topic, setTopic] = useState<string>(c?.topic ?? '');
  const [icon, setIcon] = useState<string>(c?.icon ?? '');
  const [slow, setSlow] = useState<number>(c?.slowmode_seconds ?? 0);
  const [arch, setArch] = useState<boolean>(c?.archived ?? false);
  if (!c) return null;
  const save = async () => { const r = await f.act(() => api.updateChannel(c.id, name.trim(), topic.trim(), icon.trim(), slow, arch).then(() => true), 'Channel saved'); if (r) { await f.refreshChannels(); onClose(); } };
  const members = c.kind === 'private' || c.kind === 'dm' ? c.members.map((id) => f.byId(id)).filter((x): x is FProfile => !!x) : [];
  return (
    <Sheet title={c.kind === 'dm' ? 'Conversation' : '#' + c.name} onClose={onClose}>
      {c.kind !== 'dm' && c.topic !== '' && <p>{c.topic}</p>}
      <div className="yk-kv"><span>Type</span><strong>{c.kind === 'announcement' ? 'Announcements' : c.kind === 'private' ? 'Private' : c.kind === 'dm' ? 'Private message' : 'Open to everyone'}</strong></div>
      {c.slowmode_seconds > 0 && <div className="yk-kv"><span>Slow mode</span><strong>{c.slowmode_seconds}s</strong></div>}
      {members.length > 0 && <div className="fm-people">{members.map((m) => <div key={m.user_id} className="fm-prow"><Avatar p={m} size={36} /><span><b>{m.display_name}</b><small>@{m.username}</small></span>
        {c.kind === 'private' && admin && m.user_id !== f.meId && <button type="button" className="yk-textbtn" onClick={() => void f.act(() => api.channelMember(c.id, m.user_id, false).then(() => true), 'Removed').then(() => f.refreshChannels())}>Remove</button>}</div>)}</div>}
      {c.kind === 'private' && admin && (
        <label className="fm-lab">Add a member<select className="yk-in" value="" onChange={(e) => { const v = e.target.value; if (v !== '') void f.act(() => api.channelMember(c.id, v, true).then(() => true), 'Added').then(() => f.refreshChannels()); }}>
          <option value="">Choose…</option>{f.members.filter((m) => !c.members.includes(m.user_id) && !m.banned).map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}</select></label>
      )}
      {admin && c.kind !== 'dm' && (
        <>
          <p className="fm-sec">Edit channel</p>
          <label className="fm-lab">Name<input className="yk-in" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
          <label className="fm-lab">Topic<input className="yk-in" value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} /></label>
          <label className="fm-lab">Icon<input className="yk-in" value={icon} maxLength={4} onChange={(e) => setIcon(e.target.value)} /></label>
          <label className="fm-lab">Slow mode (seconds)<input className="yk-in" type="number" min={0} max={3600} value={slow} onChange={(e) => setSlow(Math.max(0, Math.min(3600, Number(e.target.value) || 0)))} /></label>
          <label className="fm-check"><input type="checkbox" checked={arch} onChange={(e) => setArch(e.target.checked)} /> Archived (read only)</label>
          <button type="button" className="yk-btn" onClick={() => void save()}>Save channel</button>
        </>
      )}
    </Sheet>
  );
}

export function SearchPanel({ onClose }: { onClose: () => void }) {
  const f = useForum();
  const [q, setQ] = useState<string>('');
  const [all, setAll] = useState<boolean>(false);
  const [res, setRes] = useState<FMessage[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    let dead = false;
    const t = window.setTimeout(() => { api.search(all ? null : f.activeId, q.trim()).then((r) => { if (!dead) setRes(r); }).catch(() => { if (!dead) setRes([]); }); }, 300);
    return () => { dead = true; window.clearTimeout(t); };
  }, [q, all, f.activeId]);
  return (
    <Sheet title="Search" onClose={onClose}>
      <label className="fm-search"><Search size={16} /><input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search messages" aria-label="Search messages" /></label>
      <label className="fm-check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Search every channel I can see</label>
      {res === null ? <p className="fm-muted">Type at least 2 letters.</p> : res.length === 0 ? <p className="fm-muted">Nothing found.</p> : (
        <div className="fm-people">{res.map((m) => (
          <button key={m.id} type="button" onClick={() => { onClose(); void f.jumpTo(m); }}><Avatar p={f.byId(m.user_id)} size={36} />
            <span><b>{f.byId(m.user_id)?.display_name ?? 'Member'} <small>{new Date(m.created_at).toLocaleDateString([], { day: 'numeric', month: 'short' })}</small></b><small>{m.body.slice(0, 120)}</small></span></button>
        ))}</div>
      )}
    </Sheet>
  );
}

export function AdminPanel({ onClose }: { onClose: () => void }) {
  const f = useForum();
  const [tab, setTab] = useState<'reports' | 'audit'>('reports');
  const [reports, setReports] = useState<FReport[] | null>(null);
  const [audit, setAudit] = useState<FAudit[] | null>(null);
  const admin = (f.me?.rank ?? 0) >= 2;
  const load = () => { void api.reports().then(setReports).catch(() => setReports([])); if (admin) void api.audit().then(setAudit).catch(() => setAudit([])); };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet title="Admin tools" onClose={onClose} wide>
      <div className="yk-seg" role="group"><button type="button" className={tab === 'reports' ? 'is-on' : ''} onClick={() => setTab('reports')}>Reports{reports && reports.length > 0 ? ' · ' + reports.length : ''}</button>
        {admin && <button type="button" className={tab === 'audit' ? 'is-on' : ''} onClick={() => setTab('audit')}>Audit log</button>}</div>
      {tab === 'reports' ? (reports === null ? <p className="fm-muted">Loading…</p> : reports.length === 0 ? <p className="fm-muted">No open reports.</p> : reports.map((r) => (
        <div key={r.id} className="fm-report">
          <p><b>{f.byId(r.message.user_id)?.display_name ?? 'Member'}</b>: {r.message.deleted_at ? 'Deleted message' : r.message.body.slice(0, 200) || 'Attachment'}</p>
          <small>Reported by {f.byId(r.reporter_id)?.display_name ?? 'a member'}: {r.reason}</small>
          <div className="fm-actions">
            <button type="button" className="yk-ghost" onClick={() => { onClose(); void f.jumpTo(r.message); }}>View</button>
            <button type="button" className="yk-ghost is-danger" onClick={() => void f.act(() => api.remove(r.message.id).then(() => true), 'Message removed').then(() => api.resolveReport(r.id)).then(load)}>Delete message</button>
            <button type="button" className="yk-ghost" onClick={() => void f.act(() => api.resolveReport(r.id).then(() => true), 'Report closed').then(load)}>Dismiss</button>
          </div>
        </div>))) : (audit === null ? <p className="fm-muted">Loading…</p> : audit.length === 0 ? <p className="fm-muted">Nothing logged yet.</p> : (
        <div className="fm-audit">{audit.map((a) => <div key={a.id} className="yk-kv"><span>{new Date(a.created_at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span><strong>{f.byId(a.actor_id)?.display_name ?? 'System'} · {a.action.replace(/_/g, ' ')}{a.target_user_id ? ' · ' + (f.byId(a.target_user_id)?.display_name ?? '') : ''}</strong></div>)}</div>))}
    </Sheet>
  );
}
// yk-eof
