import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { REGISTRY, GROUPS, PRESETS } from './registry';
import { clearCache, useCfg } from './config';
import { errMsg, fmtDate, loadServerValues, resetEverything, saveChanges } from './admin';
import { Confirm, copyText, NoteBar, Panel } from './ui';
import type { Note } from './ui';

interface Stats { users: number; admins: number; blocked: number; maintainers: number; settings: number; announcements: number; audit_24h: number; maintenance: boolean }

export function OverviewTab({ refreshKey, onChanged }: { refreshKey: number; onChanged: () => void }) {
  const [st, setSt] = useState<Stats | null>(null);
  const [mts, setMts] = useState<{ email: string; note: string; created_at: string }[]>([]);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const cfg = useCfg();

  useEffect(() => {
    let live = true;
    void (async () => {
      const a = await supabase.rpc('m_stats');
      const b = await supabase.rpc('m_list_maintainers');
      if (!live) return;
      if (a.error) setNote({ kind: 'err', text: a.error.message + ' Run yaks-supabase-v120.sql first if you have not.' }); else setSt(a.data as Stats);
      if (!b.error && Array.isArray(b.data)) setMts(b.data as typeof mts);
    })();
    return () => { live = false; };
  }, [refreshKey]);

  const run = async (changes: Record<string, string | boolean>, ok: string) => {
    setBusy(true); setNote(null);
    try { await saveChanges(changes); setNote({ kind: 'ok', text: ok }); onChanged(); } catch (e) { setNote({ kind: 'err', text: errMsg(e) }); } finally { setBusy(false); }
  };
  const close = (min: number | null) => run({
    'maintenance.on': true,
    'maintenance.until': min ? new Date(Date.now() + min * 60000).toISOString() : '',
  }, 'The app is closed' + (min ? ' for ' + min + ' minutes.' : ' until you reopen it.'));
  const open = () => run({ 'maintenance.on': false, 'maintenance.until': '' }, 'The app is open again.');
  const on = cfg['maintenance.on'] === true;
  const changedCount = REGISTRY.filter((i) => cfg[i.k] !== i.d).length;

  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      <Panel title="Maintenance" sub={on ? 'The app is CLOSED for everyone except maintainers.' : 'The app is open.'}>
        {on ? (
          <button type="button" className="mt-btn is-main" disabled={busy} onClick={() => void open()}>Reopen the app now</button>
        ) : (
          <div className="mt-bar">
            <Confirm label="Close for 15 min" again="Tap again to close" danger disabled={busy} onYes={() => void close(15)} />
            <Confirm label="Close for 1 hour" again="Tap again to close" danger disabled={busy} onYes={() => void close(60)} />
            <Confirm label="Close for 3 hours" again="Tap again to close" danger disabled={busy} onYes={() => void close(180)} />
            <Confirm label="Close until I reopen" again="Tap again to close" danger disabled={busy} onYes={() => void close(null)} />
          </div>
        )}
        <p className="mt-fine">While closed, the database also refuses trading data to everyone. Edit the message and colours in Settings.</p>
      </Panel>
      <div className="mt-grid">
        {([['Users', st?.users], ['Administrators', st?.admins], ['Blocked', st?.blocked], ['Maintainers', st?.maintainers], ['Active announcements', st?.announcements], ['Actions in 24 h', st?.audit_24h]] as [string, number | undefined][]).map(([l, n]) => (
          <div key={l} className="mt-stat"><b>{n ?? '–'}</b><span>{l}</span></div>
        ))}
      </div>
      <Panel title="This console" sub={REGISTRY.length + ' controls in ' + GROUPS.length + ' groups, ' + PRESETS.length + ' presets. ' + changedCount + ' changed from the standard look.'}>
        <p className="mt-fine">Modules, login page, colours, fonts, dashboard look, forum switches, notices, maintenance, user blocking, announcements, audit log, export and import.</p>
      </Panel>
      <Panel title="Maintainers" sub="Added and removed only in the Supabase SQL editor, never from the app.">
        <ul className="mt-plain">{mts.map((m) => <li key={m.email}><b>{m.email}</b> <span>{m.note} · since {fmtDate(m.created_at)}</span></li>)}</ul>
        <button type="button" className="mt-btn is-ghost" onClick={() => void copyText("insert into public.maintainers (user_id, email, note)\nselect id, email, 'Name' from auth.users where lower(email) = 'someone@example.com'\non conflict (user_id) do nothing;")}>Copy the SQL to add one</button>
      </Panel>
    </div>
  );
}

interface U { id: string; email: string; full_name: string | null; role: string; created_at: string; last_sign_in_at: string | null; blocked: boolean; reason: string; is_maintainer: boolean }

export function UsersTab() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<U[]>([]);
  const [note, setNote] = useState<Note>(null);
  const [reason, setReason] = useState<Record<string, string>>({});
  const load = useCallback(async (s: string) => {
    const { data, error } = await supabase.rpc('m_list_users', { p_search: s, p_limit: 100 });
    if (error) setNote({ kind: 'err', text: error.message }); else { setNote(null); setRows((data ?? []) as U[]); }
  }, []);
  useEffect(() => { const t = window.setTimeout(() => void load(q), 300); return () => window.clearTimeout(t); }, [q, load]);
  const act = async (fn: string, args: Record<string, unknown>, ok: string) => {
    const { error } = await supabase.rpc(fn, args);
    if (error) setNote({ kind: 'err', text: error.message }); else { setNote({ kind: 'ok', text: ok }); await load(q); }
  };
  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      <input className="mt-in" type="search" placeholder="Search by email or name" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="mt-fine">Roles are shown, not editable here. A role is changed only in the SQL editor.</p>
      {rows.map((u) => (
        <div key={u.id} className="mt-user">
          <div><b>{u.email}</b> <span className={'mt-pill' + (u.role === 'admin' ? ' is-info' : '')}>{u.role ?? 'no profile'}</span>
            {u.is_maintainer && <span className="mt-pill is-info">maintainer</span>}{u.blocked && <span className="mt-pill is-bad">blocked</span>}</div>
          <small>{u.full_name || 'No name'} · joined {fmtDate(u.created_at)} · last sign-in {fmtDate(u.last_sign_in_at)}</small>
          {u.blocked && u.reason && <small>Reason: {u.reason}</small>}
          {!u.is_maintainer && (
            <div className="mt-bar">
              {u.blocked
                ? <button type="button" className="mt-btn is-ghost" onClick={() => void act('m_set_blocked', { p_user: u.id, p_blocked: false, p_reason: '' }, 'Unblocked.')}>Unblock</button>
                : <>
                  <input className="mt-in" placeholder="Reason (optional)" aria-label={'Reason for ' + u.email} maxLength={300} value={reason[u.id] ?? ''} onChange={(e) => setReason({ ...reason, [u.id]: e.target.value })} />
                  <Confirm label="Block" again="Tap again to block" danger onYes={() => void act('m_set_blocked', { p_user: u.id, p_blocked: true, p_reason: reason[u.id] ?? '' }, 'Blocked and signed out.')} />
                </>}
              <Confirm label="Sign out everywhere" again="Tap again to sign out" onYes={() => void act('m_sign_out_user', { p_user: u.id }, 'Signed out.')} />
            </div>
          )}
        </div>
      ))}
      {rows.length === 0 && !note && <p className="mt-fine">No users found.</p>}
    </div>
  );
}

interface A { id: string; title: string; body: string; level: string; show_on: string; starts_at: string; ends_at: string | null; active: boolean }

export function AnnouncementsTab() {
  const [rows, setRows] = useState<A[]>([]);
  const [note, setNote] = useState<Note>(null);
  const [f, setF] = useState({ title: '', body: '', level: 'info', show_on: 'all', ends: '' });
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) setNote({ kind: 'err', text: error.message }); else setRows((data ?? []) as A[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const add = async () => {
    if (!f.title.trim()) { setNote({ kind: 'err', text: 'Write a title.' }); return; }
    const row: Record<string, unknown> = { title: f.title.trim().slice(0, 120), body: f.body.slice(0, 2000), level: f.level, show_on: f.show_on };
    if (f.ends) row.ends_at = new Date(f.ends).toISOString();
    const { error } = await supabase.from('announcements').insert(row);
    if (error) setNote({ kind: 'err', text: error.message }); else { setNote({ kind: 'ok', text: 'Published. It shows on phones within about 90 seconds.' }); setF({ title: '', body: '', level: 'info', show_on: 'all', ends: '' }); await load(); }
  };
  const toggle = async (a: A) => { const { error } = await supabase.from('announcements').update({ active: !a.active }).eq('id', a.id); if (error) setNote({ kind: 'err', text: error.message }); else await load(); };
  const del = async (a: A) => { const { error } = await supabase.from('announcements').delete().eq('id', a.id); if (error) setNote({ kind: 'err', text: error.message }); else await load(); };
  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      <Panel title="New announcement">
        <div className="mt-form">
          <input className="mt-in" placeholder="Title" aria-label="Title" maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <textarea className="mt-in" rows={3} placeholder="Message (optional)" aria-label="Message" maxLength={2000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          <select className="mt-in" aria-label="Level" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>
            <option value="info">Information</option><option value="success">Good news</option><option value="warning">Warning</option><option value="critical">Critical</option>
          </select>
          <select className="mt-in" aria-label="Where to show" value={f.show_on} onChange={(e) => setF({ ...f, show_on: e.target.value })}>
            <option value="all">Everywhere</option><option value="login">Sign-in pages only</option><option value="dashboard">Inside the app only</option>
          </select>
          <label className="mt-fine">Hide automatically at (optional)<input className="mt-in" type="datetime-local" value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} /></label>
          <button type="button" className="mt-btn is-main" onClick={() => void add()}>Publish</button>
        </div>
      </Panel>
      {rows.map((a) => (
        <div key={a.id} className="mt-user">
          <div><b>{a.title}</b> <span className="mt-pill">{a.level}</span> <span className="mt-pill">{a.show_on}</span>{!a.active && <span className="mt-pill is-bad">off</span>}</div>
          {a.body && <small>{a.body}</small>}
          <small>From {fmtDate(a.starts_at)} {a.ends_at ? 'until ' + fmtDate(a.ends_at) : '· no end'}</small>
          <div className="mt-bar">
            <button type="button" className="mt-btn is-ghost" onClick={() => void toggle(a)}>{a.active ? 'Switch off' : 'Switch on'}</button>
            <Confirm label="Delete" again="Tap again to delete" danger onYes={() => void del(a)} />
          </div>
        </div>
      ))}
      {rows.length === 0 && <p className="mt-fine">No announcements yet.</p>}
    </div>
  );
}

interface L { id: number; at: string; actor_email: string | null; action: string; target: string; detail: Record<string, unknown> }

export function AuditTab() {
  const [rows, setRows] = useState<L[]>([]);
  const [note, setNote] = useState<Note>(null);
  const [q, setQ] = useState('');
  const [more, setMore] = useState(true);
  const load = useCallback(async (before: number | null) => {
    let r = supabase.from('maintainer_audit').select('*').order('id', { ascending: false }).limit(50);
    if (before) r = r.lt('id', before);
    const { data, error } = await r;
    if (error) { setNote({ kind: 'err', text: error.message }); return; }
    const got = (data ?? []) as L[];
    setMore(got.length === 50);
    setRows((p) => (before ? [...p, ...got] : got));
  }, []);
  useEffect(() => { void load(null); }, [load]);
  const shown = rows.filter((r) => !q.trim() || (r.action + ' ' + r.target + ' ' + (r.actor_email ?? '')).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      <input className="mt-in" type="search" placeholder="Filter the log" aria-label="Filter the log" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="mt-fine">Every maintainer action is recorded. The log cannot be edited or deleted from the app.</p>
      {shown.map((r) => (
        <div key={r.id} className="mt-audit"><b>{r.action}</b> <span>{r.target}</span><small>{fmtDate(r.at)} · {r.actor_email ?? 'SQL editor'}</small></div>
      ))}
      {more && rows.length > 0 && <button type="button" className="mt-btn is-ghost" onClick={() => void load(rows[rows.length - 1].id)}>Load older</button>}
    </div>
  );
}

export function ToolsTab({ onChanged }: { onChanged: () => void }) {
  const [note, setNote] = useState<Note>(null);
  const [server, setServer] = useState('');
  useEffect(() => { void loadServerValues().then((v) => setServer(String(Object.keys(v).length))).catch(() => setServer('?')); }, []);
  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      <Panel title="Reset" sub={server + ' settings are saved on the server.'}>
        <Confirm label="Reset every setting to standard" again="Tap again: this undoes all changes" danger
          onYes={() => { void resetEverything().then(() => { setNote({ kind: 'ok', text: 'Everything is back to standard.' }); onChanged(); }).catch((e) => setNote({ kind: 'err', text: errMsg(e) })); }} />
      </Panel>
      <Panel title="This device">
        <button type="button" className="mt-btn is-ghost" onClick={() => { clearCache(); setNote({ kind: 'ok', text: 'This phone will fetch fresh settings.' }); }}>Clear the settings kept on this device</button>
      </Panel>
      <Panel title="How it is protected">
        <ul className="mt-plain">
          <li>Only accounts listed in the maintainers table, signed in with the authenticator code, can change anything. The database checks this, not the screen.</li>
          <li>Maintenance and blocking are enforced by the database as well as shown on screen.</li>
          <li>Roles and maintainers are never changed from the app.</li>
        </ul>
      </Panel>
    </div>
  );
}
// yk-eof
