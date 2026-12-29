import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import './clients.css';

interface Req { id: string; full_name: string; email: string; status: 'pending' | 'approved' | 'rejected'; created_at: string; decided_at: string | null }
type Note = { kind: 'ok' | 'err'; text: string } | null;
const when = (iso: string): string => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''; };

/** Requests made on the client sign-in page. Approving one creates the client account with the password they chose. */
export default function ClientRequests({ onDone }: { onDone: () => void }) {
  const [rows, setRows] = useState<Req[] | 'loading' | 'missing'>('loading');
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    const r = await supabase.rpc('client_request_list');
    if (r.error) { setRows('missing'); return; }
    setRows((r.data ?? []) as Req[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const decide = async (id: string, yes: boolean): Promise<void> => {
    setBusy(id); setNote(null);
    const { error } = await supabase.rpc('client_request_decide', { p_id: id, p_approve: yes });
    setBusy('');
    if (error) { setNote({ kind: 'err', text: error.message }); void load(); return; }
    setNote({ kind: 'ok', text: yes ? 'Approved. The client can now sign in with the password they chose.' : 'Request declined.' });
    void load(); if (yes) onDone();
  };
  const pending = Array.isArray(rows) ? rows.filter((r) => r.status === 'pending') : [];
  const done = Array.isArray(rows) ? rows.filter((r) => r.status !== 'pending').slice(0, 8) : [];
  return (
    <section className="cl-panel">
      <h2>Account requests{pending.length > 0 && <span className="cl-badge">{pending.length}</span>}</h2>
      <p>People who asked for an account on the client sign-in page. You never see their password. Approve to let them in.</p>
      {note && <div className={'cl-note is-' + note.kind} role={note.kind === 'err' ? 'alert' : 'status'}>{note.text}</div>}
      {rows === 'loading' && <p className="cl-fine">Loading...</p>}
      {rows === 'missing' && <p className="cl-fine">Requests are not switched on yet. Run yaks-supabase-site.sql once in the Supabase SQL Editor, then open this screen again.</p>}
      {Array.isArray(rows) && pending.length === 0 && <div className="cl-empty">No requests waiting.</div>}
      {pending.map((r) => (
        <div key={r.id} className="cl-row">
          <div><b>{r.full_name}</b></div>
          <small>{r.email} · asked {when(r.created_at)}</small>
          <div className="cl-bar">
            <button type="button" className="cl-btn cl-small" disabled={busy === r.id} onClick={() => void decide(r.id, true)}>{busy === r.id ? 'Working...' : 'Approve'}</button>
            <button type="button" className="cl-btn cl-danger cl-small" disabled={busy === r.id} onClick={() => void decide(r.id, false)}>Decline</button>
          </div>
        </div>
      ))}
      {done.length > 0 && <p className="cl-fine">Recently decided</p>}
      {done.map((r) => <div key={r.id} className="cl-row"><div><b>{r.full_name}</b><span className={'cl-pill' + (r.status === 'rejected' ? ' is-bad' : '')}>{r.status}</span></div><small>{r.email} · {r.decided_at ? when(r.decided_at) : ''}</small></div>)}
      <div className="cl-bar"><button type="button" className="cl-btn cl-ghost cl-small" onClick={() => void load()}>Refresh</button></div>
    </section>
  );
}
// yk-eof
