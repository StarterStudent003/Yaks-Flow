import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { fmtDate } from './admin';
import { Confirm, copyText, NoteBar, Panel } from './ui';
import type { Note } from './ui';
import './team.css';

const OWNER_EMAIL = 'owner@yaks.com';
type Level = 'app' | 'maintainer' | 'none';
interface U { id: string; email: string; full_name: string | null; role: string; created_at: string; last_sign_in_at: string | null; blocked: boolean; reason: string; is_maintainer: boolean }
interface Cred { email: string; password: string; level: Level; why: string }

const LEVEL_TEXT: Record<Level, string> = {
  app: 'App user',
  maintainer: 'Maintainer (app and console)',
  none: 'No access',
};

const levelOf = (u: U): Level => (u.is_maintainer ? 'maintainer' : u.role === 'admin' ? 'app' : 'none');

/** A random password from a set without look-alike letters. Always has a letter and a digit. */
export function makePassword(len = 14): string {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const D = '23456789';
  const S = '@#%+=?';
  const all = L + D + S;
  const pick = (set: string): string => {
    const a = new Uint32Array(1);
    const lim = Math.floor(0x100000000 / set.length) * set.length;
    do { crypto.getRandomValues(a); } while (a[0] >= lim);
    return set.charAt(a[0] % set.length);
  };
  const out = [pick(L), pick(L), pick(D), pick(D), pick(S)];
  while (out.length < len) out.push(pick(all));
  for (let i = out.length - 1; i > 0; i--) {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    const j = a[0] % (i + 1);
    const t = out[i] as string; out[i] = out[j] as string; out[j] = t;
  }
  return out.join('');
}

export function passwordProblem(p: string): string {
  if (p.length < 10) return 'Use at least 10 characters.';
  if (p.length > 72) return 'Use 72 characters or fewer.';
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) return 'Use letters and numbers.';
  return '';
}

const invite = (c: Cred): string =>
  'Yaks Trading Flow sign-in\n' +
  'Address: ' + window.location.origin + '/login\n' +
  'Email: ' + c.email + '\n' +
  'Password: ' + c.password + '\n' +
  (c.level === 'maintainer' ? 'Maintainer console: ' + window.location.origin + '/maintainer/login\n' : '') +
  'On first sign-in you will be asked to set up the two-step code. Change your password after signing in.';

export default function TeamTab() {
  const [rows, setRows] = useState<U[]>([]);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState(() => makePassword());
  const [show, setShow] = useState(true);
  const [level, setLevel] = useState<Level>('app');
  const [cred, setCred] = useState<Cred | null>(null);
  const [copied, setCopied] = useState(false);
  const [rp, setRp] = useState<Record<string, string>>({});
  const [lv, setLv] = useState<Record<string, Level>>({});

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('m_list_users', { p_search: '', p_limit: 300 });
    if (error) setNote({ kind: 'err', text: error.message }); else setRows((data ?? []) as U[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const create = async () => {
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { setNote({ kind: 'err', text: 'Enter a valid email address.' }); return; }
    const pr = passwordProblem(pw);
    if (pr) { setNote({ kind: 'err', text: pr }); return; }
    setBusy(true); setNote(null);
    const { error } = await supabase.rpc('m_create_user', { p_email: e, p_password: pw, p_full_name: name.trim(), p_level: level });
    setBusy(false);
    if (error) { setNote({ kind: 'err', text: error.message }); return; }
    setCred({ email: e, password: pw, level, why: 'Account created' });
    setCopied(false); setName(''); setEmail(''); setPw(makePassword());
    await load();
  };

  const resetPw = async (u: U) => {
    const p = rp[u.id] ?? '';
    const pr = passwordProblem(p);
    if (pr) { setNote({ kind: 'err', text: pr }); return; }
    const { error } = await supabase.rpc('m_set_user_password', { p_user: u.id, p_password: p });
    if (error) { setNote({ kind: 'err', text: error.message }); return; }
    setCred({ email: u.email, password: p, level: levelOf(u), why: 'Password changed. Old sessions were ended' });
    setCopied(false); setRp({ ...rp, [u.id]: '' });
  };

  const setAccess = async (u: U) => {
    const l = lv[u.id] ?? levelOf(u);
    const { error } = await supabase.rpc('m_set_user_access', { p_user: u.id, p_level: l });
    if (error) setNote({ kind: 'err', text: error.message }); else { setNote({ kind: 'ok', text: 'Access updated for ' + u.email + '.' }); await load(); }
  };

  const del = async (u: U) => {
    const { error } = await supabase.rpc('m_delete_user', { p_user: u.id });
    if (error) setNote({ kind: 'err', text: error.message }); else { setNote({ kind: 'ok', text: u.email + ' was deleted.' }); await load(); }
  };

  const team = rows.filter((u) => u.email.toLowerCase() !== OWNER_EMAIL);

  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      {cred && (
        <Panel title={cred.why} sub="Copy this now. The password is not stored anywhere readable, so it cannot be shown again.">
          <pre className="tm-cred" aria-label="New sign-in details">{invite(cred)}</pre>
          <div className="mt-bar">
            <button type="button" className="mt-btn" onClick={() => { void copyText(invite(cred)).then((ok) => setCopied(ok)); }}>{copied ? 'Copied' : 'Copy sign-in details'}</button>
            <button type="button" className="mt-btn is-ghost" onClick={() => setCred(null)}>I have saved it, hide</button>
          </div>
        </Panel>
      )}
      <Panel title="Give someone access" sub="Create an email and password, then send the details to that person. Only the owner can do this.">
        <form className="mt-form tm-form" onSubmit={(ev) => { ev.preventDefault(); void create(); }}>
          <label>Full name<input className="mt-in" value={name} maxLength={120} autoComplete="off" onChange={(ev) => setName(ev.target.value)} /></label>
          <label>Email<input className="mt-in" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" value={email} onChange={(ev) => setEmail(ev.target.value)} required /></label>
          <label>Password
            <span className="tm-pw">
              <input className="mt-in" type={show ? 'text' : 'password'} autoComplete="new-password" spellCheck={false} value={pw} onChange={(ev) => setPw(ev.target.value)} />
              <button type="button" className="mt-btn is-ghost mt-small" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
              <button type="button" className="mt-btn is-ghost mt-small" onClick={() => { setPw(makePassword()); setShow(true); }}>New random</button>
            </span>
          </label>
          <label>Access
            <select className="mt-in" value={level} onChange={(ev) => setLevel(ev.target.value as Level)}>
              <option value="app">{LEVEL_TEXT.app}</option>
              <option value="maintainer">{LEVEL_TEXT.maintainer}</option>
            </select>
          </label>
          <p className="mt-fine">Everyone signs in with email, password and the two-step code, which they set up on first sign-in. Nothing here weakens that.</p>
          <button type="submit" className="mt-btn" disabled={busy}>{busy ? 'Creating...' : 'Create account'}</button>
        </form>
      </Panel>
      <Panel title="Your team" sub={team.length + ' account' + (team.length === 1 ? '' : 's') + ' besides yours'}>
        {team.length === 0 && <p className="mt-fine">No one yet. Create the first account above.</p>}
        {team.map((u) => (
          <div key={u.id} className="mt-user">
            <div><b>{u.email}</b> <span className={'mt-pill' + (levelOf(u) !== 'none' ? ' is-info' : '')}>{levelOf(u) === 'maintainer' ? 'maintainer' : levelOf(u) === 'app' ? 'app user' : 'no access'}</span>
              {u.blocked && <span className="mt-pill is-bad">blocked</span>}</div>
            <small>{u.full_name || 'No name'} · created {fmtDate(u.created_at)} · last sign-in {fmtDate(u.last_sign_in_at)}</small>
            <div className="mt-bar tm-row">
              <select className="mt-in" aria-label={'Access for ' + u.email} value={lv[u.id] ?? levelOf(u)} onChange={(ev) => setLv({ ...lv, [u.id]: ev.target.value as Level })}>
                <option value="app">App user</option><option value="maintainer">Maintainer</option><option value="none">No access</option>
              </select>
              <button type="button" className="mt-btn is-ghost" onClick={() => void setAccess(u)}>Apply access</button>
            </div>
            <div className="mt-bar tm-row">
              <input className="mt-in" type="text" autoComplete="off" spellCheck={false} placeholder="New password" aria-label={'New password for ' + u.email} value={rp[u.id] ?? ''} onChange={(ev) => setRp({ ...rp, [u.id]: ev.target.value })} />
              <button type="button" className="mt-btn is-ghost mt-small" onClick={() => setRp({ ...rp, [u.id]: makePassword() })}>Random</button>
              <button type="button" className="mt-btn is-ghost" onClick={() => void resetPw(u)}>Set password</button>
            </div>
            <div className="mt-bar">
              <Confirm label="Delete account" again="Tap again to delete" danger onYes={() => void del(u)} />
            </div>
          </div>
        ))}
      </Panel>
    </div>
  );
}
// yk-eof
