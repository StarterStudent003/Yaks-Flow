import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api } from './backend';
import Sheet from './Sheet';
import { useForum } from './store';
import type { FMessage } from './types';
import { signal } from '../notify';

const toIso = (local: string): string | null => { if (local === '') return null; const d = new Date(local); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };

export function PollDialog({ onClose }: { onClose: () => void }) {
  const f = useForum();
  const [q, setQ] = useState<string>('');
  const [opts, setOpts] = useState<string[]>(['', '']);
  const [multi, setMulti] = useState<boolean>(false);
  const [ends, setEnds] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const clean = opts.map((o) => o.trim()).filter((o) => o !== '');
  const ok = q.trim() !== '' && clean.length >= 2;
  const go = async () => {
    if (!ok || busy) return;
    setBusy(true);
    const m = await f.act(() => api.createPoll(f.activeId, q.trim(), clean, multi, toIso(ends)));
    setBusy(false);
    if (m) { f.patch(m); signal('created', 'Poll posted', '', 'purple'); onClose(); }
  };
  return (
    <Sheet title="New poll" onClose={onClose}>
      <label className="fm-lab">Question<input className="yk-in" value={q} maxLength={200} onChange={(e) => setQ(e.target.value)} placeholder="What do you think of the London session?" /></label>
      {opts.map((o, i) => (
        <div key={i} className="fm-optrow">
          <input className="yk-in" value={o} maxLength={80} placeholder={'Option ' + (i + 1)} aria-label={'Option ' + (i + 1)} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} />
          {opts.length > 2 && <button type="button" className="fm-ic" onClick={() => setOpts(opts.filter((_, j) => j !== i))} aria-label="Remove option"><X size={18} /></button>}
        </div>
      ))}
      {opts.length < 8 && <button type="button" className="yk-ghost" onClick={() => setOpts([...opts, ''])}><Plus size={16} /> Add option</button>}
      <label className="fm-check"><input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} /> Allow several answers</label>
      <label className="fm-lab">Closes (optional)<input className="yk-in" type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} /></label>
      <button type="button" className="yk-btn" disabled={!ok || busy} onClick={() => void go()}>Post poll</button>
    </Sheet>
  );
}

export function EventDialog({ onClose }: { onClose: () => void }) {
  const f = useForum();
  const [t, setT] = useState<string>('');
  const [d, setD] = useState<string>('');
  const [s, setS] = useState<string>('');
  const [e, setE] = useState<string>('');
  const [loc, setLoc] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const ok = t.trim() !== '' && toIso(s) !== null;
  const go = async () => {
    if (!ok || busy) return;
    setBusy(true);
    const m = await f.act(() => api.createEvent(f.activeId, t.trim(), d.trim(), toIso(s) as string, toIso(e), loc.trim()));
    setBusy(false);
    if (m) { f.patch(m); signal('created', 'Event posted', '', 'purple'); onClose(); }
  };
  return (
    <Sheet title="New event" onClose={onClose}>
      <label className="fm-lab">Title<input className="yk-in" value={t} maxLength={120} onChange={(x) => setT(x.target.value)} placeholder="Live London open" /></label>
      <label className="fm-lab">Starts<input className="yk-in" type="datetime-local" value={s} onChange={(x) => setS(x.target.value)} /></label>
      <label className="fm-lab">Ends (optional)<input className="yk-in" type="datetime-local" value={e} onChange={(x) => setE(x.target.value)} /></label>
      <label className="fm-lab">Where (optional)<input className="yk-in" value={loc} maxLength={120} onChange={(x) => setLoc(x.target.value)} placeholder="Voice room, Zoom, Lagos…" /></label>
      <label className="fm-lab">Details (optional)<textarea className="yk-in" value={d} maxLength={1000} onChange={(x) => setD(x.target.value)} /></label>
      <button type="button" className="yk-btn" disabled={!ok || busy} onClick={() => void go()}>Post event</button>
    </Sheet>
  );
}

export function ReportDialog({ m, onClose }: { m: FMessage; onClose: () => void }) {
  const f = useForum();
  const [r, setR] = useState<string>('');
  const go = async () => { if (r.trim() === '') return; const x = await f.act(() => api.report(m.id, r.trim()).then(() => true)); if (x) { signal('saved', 'Report sent to the admins', '', 'purple'); onClose(); } };
  return (
    <Sheet title="Report message" onClose={onClose}>
      <p className="fm-muted">Admins will review it. The person is not told who reported.</p>
      <label className="fm-lab">What is wrong?<textarea className="yk-in" value={r} maxLength={500} onChange={(e) => setR(e.target.value)} /></label>
      <button type="button" className="yk-btn" disabled={r.trim() === ''} onClick={() => void go()}>Send report</button>
    </Sheet>
  );
}

export function NewChannelDialog({ onClose }: { onClose: () => void }) {
  const f = useForum();
  const staff = (f.me?.rank ?? 0) >= 2;
  const [tab, setTab] = useState<'dm' | 'group' | 'channel' | 'room'>('dm');
  const [name, setName] = useState<string>('');
  const [topic, setTopic] = useState<string>('');
  const icon = 'chat';
  const [kind, setKind] = useState<'public' | 'announcement' | 'private'>('public');
  const [slow, setSlow] = useState<number>(0);
  const [pick, setPick] = useState<string[]>([]);
  const [q, setQ] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const people = f.members.filter((m) => m.user_id !== f.meId && !m.banned && (q === '' || m.display_name.toLowerCase().includes(q.toLowerCase()) || m.username.includes(q.toLowerCase())));
  const finish = async (c: { id: string } | null) => { setBusy(false); if (c) { await f.refreshChannels(); f.open(c.id); onClose(); } };
  const makeRoom = async () => { setBusy(true); await finish(await f.act(() => api.createChannel(name.trim(), topic.trim(), icon, kind, slow, pick))); };
  const makeGroup = async () => { setBusy(true); await finish(await f.act(() => api.createGroup(name.trim(), topic.trim(), '', pick), 'Group created')); };
  const makeChannel = async () => { setBusy(true); await finish(await f.act(() => api.createBroadcast(name.trim(), topic.trim(), ''), 'Channel created')); };
  const tabs: { k: 'dm' | 'group' | 'channel' | 'room'; label: string; show: boolean }[] = [
    { k: 'dm', label: 'Message', show: true }, { k: 'group', label: 'New group', show: true },
    { k: 'channel', label: 'New channel', show: staff }, { k: 'room', label: 'Room', show: staff },
  ];
  const picker = (
    <>
      <input className="yk-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a member" aria-label="Find a member" />
      <div className="fm-people">{people.length === 0 ? <p className="fm-muted">No members found.</p> : people.map((m) => (
        <label key={m.user_id} className="fm-check fm-pickrow"><input type="checkbox" checked={pick.includes(m.user_id)} onChange={(e) => setPick(e.target.checked ? [...pick, m.user_id] : pick.filter((x) => x !== m.user_id))} /> {m.display_name} <small>@{m.username}</small></label>
      ))}</div>
    </>
  );
  return (
    <Sheet title="Start something" onClose={onClose}>
      <div className="yk-seg" role="group" aria-label="What to start">{tabs.filter((t) => t.show).map((t) => <button key={t.k} type="button" className={tab === t.k ? 'is-on' : ''} onClick={() => setTab(t.k)}>{t.label}</button>)}</div>
      {tab === 'dm' && (
        <>
          <input className="yk-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a member" aria-label="Find a member" />
          <div className="fm-people">{people.length === 0 ? <p className="fm-muted">No members found.</p> : people.map((m) => (
            <button key={m.user_id} type="button" onClick={() => { void f.openDm(m.user_id).then(onClose); }}><span className="fm-chicon">{m.display_name.slice(0, 1).toUpperCase()}</span><span><b>{m.display_name}</b><small>@{m.username}</small></span></button>
          ))}</div>
        </>
      )}
      {tab === 'group' && (
        <>
          <label className="fm-lab">Group name<input className="yk-in" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} placeholder="Gold traders" /></label>
          <label className="fm-lab">About (optional)<input className="yk-in" value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} /></label>
          <p className="fm-sec">Add people{pick.length > 0 ? ' · ' + pick.length : ''}</p>
          {picker}
          <p className="fm-muted">You will be the admin. You can add a photo and an invite link afterwards.</p>
          <button type="button" className="yk-btn" disabled={busy || name.trim() === ''} onClick={() => void makeGroup()}>Create group</button>
        </>
      )}
      {tab === 'channel' && (
        <>
          <p className="fm-muted">A channel is one-way: only its admins post, and everyone else subscribes to read. Subscribers see views, not each other.</p>
          <label className="fm-lab">Channel name<input className="yk-in" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} placeholder="Yaks market updates" /></label>
          <label className="fm-lab">About (optional)<input className="yk-in" value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} /></label>
          <button type="button" className="yk-btn" disabled={busy || name.trim() === ''} onClick={() => void makeChannel()}>Create channel</button>
        </>
      )}
      {tab === 'room' && (
        <>
          <label className="fm-lab">Name<input className="yk-in" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="gold-room" /></label>
          <label className="fm-lab">Topic<input className="yk-in" value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} /></label>
          <div className="yk-seg" role="group" aria-label="Type">{(['public', 'announcement', 'private'] as const).map((k) => <button key={k} type="button" className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>{k === 'public' ? 'Open' : k === 'announcement' ? 'Announcements' : 'Private'}</button>)}</div>
          <label className="fm-lab">Slow mode (seconds between messages, 0 = off)<input className="yk-in" type="number" min={0} max={3600} value={slow} onChange={(e) => setSlow(Math.max(0, Math.min(3600, Number(e.target.value) || 0)))} /></label>
          {kind === 'private' && picker}
          <button type="button" className="yk-btn" disabled={busy || name.trim() === ''} onClick={() => void makeRoom()}>Create room</button>
        </>
      )}
    </Sheet>
  );
}
// yk-eof
