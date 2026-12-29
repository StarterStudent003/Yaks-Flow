import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { makePassword, passwordProblem } from '../maintain/TeamTab';
import ClientRequests from './ClientRequests';
import './clients.css';

interface C { id: string; email: string; full_name: string | null; created_at: string; last_sign_in_at: string | null; blocked: boolean; reason: string }
interface MM { client_id: string; mentor_id: string; mentor_name: string }
interface Ch { id: string; name: string }
interface Rep { id: string; title: string; audience: string; created_at: string }
type Note = { kind: 'ok' | 'err'; text: string } | null;

const fmt = (iso: string | null): string => {
  if (!iso) return 'never';
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'never';
};
const copy = async (s: string): Promise<boolean> => {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); document.body.removeChild(ta); return ok;
  } catch { return false; }
};

function Arm({ label, again, onYes }: { label: string; again: string; onYes: () => void }) {
  const [on, setOn] = useState(false);
  const t = useRef(0);
  useEffect(() => () => window.clearTimeout(t.current), []);
  return (
    <button type="button" className={'cl-btn cl-danger cl-small' + (on ? ' is-armed' : '')} onClick={() => {
      if (!on) { setOn(true); window.clearTimeout(t.current); t.current = window.setTimeout(() => setOn(false), 4000); return; }
      window.clearTimeout(t.current); setOn(false); onYes();
    }}>{on ? again : label}</button>
  );
}

const invite = (email: string, password: string): string =>
  'Yaks Trading Flow client sign-in\nAddress: ' + window.location.origin + '/login\nEmail: ' + email + '\nPassword: ' + password +
  '\nOn first sign-in you will set up the two-step code. Change your password after signing in.';

export default function ClientsPanel() {
  const [rows, setRows] = useState<C[]>([]);
  const [reps, setReps] = useState<Rep[]>([]);
  const [q, setQ] = useState('');
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState(() => makePassword());
  const [show, setShow] = useState(true);
  const [cred, setCred] = useState<{ why: string; email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [np, setNp] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<Record<string, string>>({});
  const [rt, setRt] = useState('');
  const [rb, setRb] = useState('');
  const [pick, setPick] = useState<string[]>([]);
  const [mm, setMm] = useState<MM[]>([]);
  const [ch, setCh] = useState<Ch[]>([]);
  const [mpick, setMpick] = useState<Record<string, string>>({});

  const load = useCallback(async (s: string) => {
    const r = await supabase.rpc('c_list', { p_search: s, p_limit: 200 });
    if (r.error) setNote({ kind: 'err', text: r.error.message }); else setRows((r.data ?? []) as C[]);
    const m1 = await supabase.rpc('c_mentor_map');
    if (!m1.error) setMm((m1.data ?? []) as MM[]);
    const m2 = await supabase.rpc('c_mentor_choices');
    if (!m2.error) setCh((m2.data ?? []) as Ch[]);
    const x = await supabase.from('shared_reports').select('id,title,audience,created_at').order('created_at', { ascending: false }).limit(30);
    if (!x.error) setReps((x.data ?? []) as Rep[]);
  }, []);
  useEffect(() => { const t = window.setTimeout(() => void load(q), 250); return () => window.clearTimeout(t); }, [q, load]);

  const create = async () => {
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { setNote({ kind: 'err', text: 'Enter a valid email address.' }); return; }
    const pr = passwordProblem(pw);
    if (pr) { setNote({ kind: 'err', text: pr }); return; }
    setBusy(true); setNote(null);
    const { error } = await supabase.rpc('c_create', { p_email: e, p_password: pw, p_full_name: name.trim() });
    setBusy(false);
    if (error) { setNote({ kind: 'err', text: error.message }); return; }
    setCred({ why: 'Client account created', email: e, password: pw });
    setCopied(false); setName(''); setEmail(''); setPw(makePassword());
    await load(q);
  };

  const act = async (fn: string, args: Record<string, unknown>, ok: string) => {
    const { error } = await supabase.rpc(fn, args);
    if (error) setNote({ kind: 'err', text: error.message }); else { setNote({ kind: 'ok', text: ok }); await load(q); }
  };

  const reset = async (c: C) => {
    const p = np[c.id] ?? '';
    const pr = passwordProblem(p);
    if (pr) { setNote({ kind: 'err', text: pr }); return; }
    const { error } = await supabase.rpc('c_set_password', { p_user: c.id, p_password: p });
    if (error) { setNote({ kind: 'err', text: error.message }); return; }
    setCred({ why: 'Password changed. Old sessions were ended', email: c.email, password: p });
    setCopied(false); setNp({ ...np, [c.id]: '' });
  };

  const publish = async () => {
    if (rt.trim() === '') { setNote({ kind: 'err', text: 'Give the report a title.' }); return; }
    const { error } = await supabase.rpc('c_publish_report', { p_title: rt.trim(), p_body: rb, p_users: pick.length ? pick : null });
    if (error) { setNote({ kind: 'err', text: error.message }); return; }
    setNote({ kind: 'ok', text: pick.length ? 'Report shared with ' + pick.length + ' client' + (pick.length === 1 ? '' : 's') + '.' : 'Report shared with every client.' });
    setRt(''); setRb(''); setPick([]); await load(q);
  };

  return (
    <div className="cl-stack">
      <ClientRequests onDone={() => void load(q)} />
      {note && <div className={'cl-note is-' + note.kind} role={note.kind === 'err' ? 'alert' : 'status'}>{note.text}</div>}
      {cred && (
        <section className="cl-panel">
          <h2>{cred.why}</h2>
          <p>Copy this now. The password is not stored anywhere readable, so it cannot be shown again.</p>
          <pre className="cl-cred" aria-label="Client sign-in details">{invite(cred.email, cred.password)}</pre>
          <div className="cl-bar">
            <button type="button" className="cl-btn" onClick={() => { void copy(invite(cred.email, cred.password)).then(setCopied); }}>{copied ? 'Copied' : 'Copy sign-in details'}</button>
            <button type="button" className="cl-btn cl-ghost" onClick={() => setCred(null)}>I have saved it, hide</button>
          </div>
        </section>
      )}
      <section className="cl-panel">
        <h2>Add a client</h2>
        <p>Create an email and password and send them to the client. A client gets the same tools as you, but only ever sees their own data.</p>
        <form className="cl-form" onSubmit={(ev) => { ev.preventDefault(); void create(); }}>
          <label>Full name<input className="cl-in" value={name} maxLength={120} autoComplete="off" onChange={(ev) => setName(ev.target.value)} /></label>
          <label>Email<input className="cl-in" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" value={email} onChange={(ev) => setEmail(ev.target.value)} required /></label>
          <label>Password
            <span className="cl-pw">
              <input className="cl-in" type={show ? 'text' : 'password'} autoComplete="new-password" spellCheck={false} value={pw} onChange={(ev) => setPw(ev.target.value)} />
              <button type="button" className="cl-btn cl-ghost cl-small" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
              <button type="button" className="cl-btn cl-ghost cl-small" onClick={() => { setPw(makePassword()); setShow(true); }}>New random</button>
            </span>
          </label>
          <button type="submit" className="cl-btn" disabled={busy}>{busy ? 'Creating...' : 'Create client'}</button>
        </form>
      </section>
      <section className="cl-panel">
        <h2>Your clients</h2>
        <input className="cl-in" type="search" placeholder="Search by name or email" aria-label="Search clients" value={q} onChange={(ev) => setQ(ev.target.value)} />
        <p className="cl-fine">You manage the account only: create, block, new password, delete. You cannot open a client&rsquo;s data or messages.</p>
        {rows.length === 0 && <div className="cl-empty">No clients yet.</div>}
        {rows.map((c) => (
          <div key={c.id} className="cl-row">
            <div><b>{c.email}</b>{c.blocked && <span className="cl-pill is-bad">blocked</span>}</div>
            <small>{c.full_name || 'No name'} · added {fmt(c.created_at)} · last sign-in {fmt(c.last_sign_in_at)}</small>
            {c.blocked && c.reason !== '' && <small>Reason: {c.reason}</small>}
            <div className="cl-mentors">
              <small>Mentors: {mm.filter((x) => x.client_id === c.id).length === 0 ? 'none yet' : ''}</small>
              {mm.filter((x) => x.client_id === c.id).map((x) => (
                <div key={x.mentor_id} className="cl-bar"><b style={{ flex: 1 }}>{x.mentor_name}</b>
                  <button type="button" className="cl-btn cl-ghost cl-small" onClick={() => void act('c_set_mentor', { p_client: c.id, p_mentor: x.mentor_id, p_on: false }, 'Mentor removed.')}>Remove</button></div>
              ))}
              <div className="cl-bar">
                <select className="cl-in" style={{ flex: '1 1 9rem' }} aria-label={'Mentor for ' + c.email} value={mpick[c.id] ?? ''} onChange={(ev) => setMpick({ ...mpick, [c.id]: ev.target.value })}>
                  <option value="">Choose a mentor</option>
                  {ch.filter((o) => !mm.some((x) => x.client_id === c.id && x.mentor_id === o.id)).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
                <button type="button" className="cl-btn cl-ghost cl-small" disabled={(mpick[c.id] ?? '') === ''} onClick={() => { void act('c_set_mentor', { p_client: c.id, p_mentor: mpick[c.id] ?? '', p_on: true }, 'Mentor added.'); setMpick({ ...mpick, [c.id]: '' }); }}>Add mentor</button>
              </div>
            </div>
            <div className="cl-bar">
              <input className="cl-in" style={{ flex: '1 1 10rem' }} type="text" autoComplete="off" spellCheck={false} placeholder="New password" aria-label={'New password for ' + c.email} value={np[c.id] ?? ''} onChange={(ev) => setNp({ ...np, [c.id]: ev.target.value })} />
              <button type="button" className="cl-btn cl-ghost cl-small" onClick={() => setNp({ ...np, [c.id]: makePassword() })}>Random</button>
              <button type="button" className="cl-btn cl-ghost cl-small" onClick={() => void reset(c)}>Set password</button>
            </div>
            <div className="cl-bar">
              {c.blocked
                ? <button type="button" className="cl-btn cl-ghost cl-small" onClick={() => void act('c_set_blocked', { p_user: c.id, p_blocked: false, p_reason: '' }, c.email + ' unblocked.')}>Unblock</button>
                : <>
                  <input className="cl-in" style={{ flex: '1 1 8rem' }} placeholder="Reason (optional)" aria-label={'Reason for ' + c.email} maxLength={300} value={reason[c.id] ?? ''} onChange={(ev) => setReason({ ...reason, [c.id]: ev.target.value })} />
                  <Arm label="Block" again="Tap again to block" onYes={() => void act('c_set_blocked', { p_user: c.id, p_blocked: true, p_reason: reason[c.id] ?? '' }, c.email + ' blocked and signed out.')} />
                </>}
              <Arm label="Delete" again="Tap again to delete" onYes={() => void act('c_delete', { p_user: c.id }, c.email + ' deleted.')} />
            </div>
          </div>
        ))}
      </section>
      <section className="cl-panel">
        <h2>Share a report</h2>
        <p>Clients read shared reports in their own Reports page. Leave everyone unticked to share with all clients.</p>
        <form className="cl-form" onSubmit={(ev) => { ev.preventDefault(); void publish(); }}>
          <label>Title<input className="cl-in" value={rt} maxLength={150} onChange={(ev) => setRt(ev.target.value)} /></label>
          <label>Report<textarea className="cl-in" value={rb} maxLength={20000} onChange={(ev) => setRb(ev.target.value)} /></label>
          {rows.length > 0 && (
            <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'grid', gap: 6 }}>
              <legend className="cl-fine">Only these clients (optional)</legend>
              {rows.map((c) => (
                <label key={c.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 500 }}>
                  <input type="checkbox" checked={pick.includes(c.id)} onChange={(ev) => setPick(ev.target.checked ? [...pick, c.id] : pick.filter((x) => x !== c.id))} />
                  {c.full_name || c.email}
                </label>
              ))}
            </fieldset>
          )}
          <button type="submit" className="cl-btn">Share report</button>
        </form>
        {reps.map((r) => (
          <div key={r.id} className="cl-row">
            <div><b>{r.title}</b><span className="cl-pill">{r.audience === 'all' ? 'all clients' : 'selected'}</span></div>
            <small>{fmt(r.created_at)}</small>
            <div className="cl-bar"><Arm label="Remove" again="Tap again to remove" onYes={() => void act('c_delete_report', { p_id: r.id }, 'Report removed.')} /></div>
          </div>
        ))}
      </section>
    </div>
  );
}
// yk-eof
