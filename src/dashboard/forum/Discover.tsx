import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { api } from './backend';
import ChatIcon from './ChatIcon';
import Sheet from './Sheet';
import { useForum } from './store';
import type { FDirEntry } from './types';
import { signal } from '../notify';

export default function Discover({ onClose }: { onClose: () => void }) {
  const f = useForum();
  const [list, setList] = useState<FDirEntry[] | null>(null);
  const [err, setErr] = useState<string>('');
  const [code, setCode] = useState<string>('');
  const [q, setQ] = useState<string>('');
  const load = () => { void api.directory().then((d) => { setList(d); setErr(''); }).catch((e) => { setList([]); setErr(e instanceof Error ? e.message : 'Could not load channels.'); }); };
  useEffect(load, []);
  const toggle = async (d: FDirEntry) => {
    const ok = await f.act(() => api.setSubscribed(d.id, !d.subscribed).then(() => true), d.subscribed ? 'Unsubscribed' : 'Subscribed');
    if (!ok) return;
    await f.refreshChannels();
    if (!d.subscribed) { f.open(d.id); onClose(); } else load();
  };
  const join = async () => {
    const m = /join=([a-z0-9]+)/i.exec(code) ?? /^([a-z0-9]{16,})$/i.exec(code.trim());
    if (!m) { signal('warning', 'Paste the invite link or code.', '', 'red'); return; }
    const ch = await f.act(() => api.joinByCode(m[1]));
    if (ch) { await f.refreshChannels(); f.open(ch.id); onClose(); }
  };
  const shown = (list ?? []).filter((d) => q.trim() === '' || d.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Sheet title="Channels and invites" onClose={onClose}>
      <input className="yk-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a channel" aria-label="Find a channel" />
      {list === null && <p className="fm-muted" role="status">Loading…</p>}
      {err !== '' && <p className="fm-muted" role="alert">{err}</p>}
      {list !== null && err === '' && shown.length === 0 && <p className="fm-muted">No channels yet. Admins can create them from the + button.</p>}
      <div className="fm-people">{shown.map((d) => (
        <div key={d.id} className="fm-prow">
          <button type="button" className="fm-prowmain" onClick={() => { if (d.subscribed) { f.open(d.id); onClose(); } }}>
            <ChatIcon c={{ name: d.name, icon: d.icon, photo: d.photo, kind: 'channel' }} size={44} />
            <span><b>{d.name}</b><small>{d.topic !== '' ? d.topic + ' · ' : ''}<Users size={11} /> {d.subscribers}</small></span>
          </button>
          <button type="button" className={d.subscribed ? 'yk-ghost' : 'yk-btn fm-minibtn'} onClick={() => void toggle(d)}>{d.subscribed ? 'Subscribed' : 'Subscribe'}</button>
        </div>
      ))}</div>
      <p className="fm-sec">Join a group</p>
      <input className="yk-in" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste an invite link or code" aria-label="Invite link or code" />
      <button type="button" className="yk-btn" disabled={code.trim() === ''} onClick={() => void join()}>Join group</button>
    </Sheet>
  );
}
// yk-eof
