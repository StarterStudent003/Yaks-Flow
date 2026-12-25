import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, LockKeyhole } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { check, useLockData, wipeLock } from './store';
import './lock.css';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export default function LockScreen() {
  const d = useLockData();
  const { signOut } = useAuth();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [ask, setAsk] = useState(false);
  const live = useRef('');
  live.current = code;

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setInterval(() => setWait((w) => { const n = w - 1000; if (n <= 0) setMsg(''); return Math.max(0, n); }), 1000);
    return () => window.clearInterval(t);
  }, [wait]);

  const submit = useCallback(async (c: string) => {
    setBusy(true);
    const r = await check(c);
    setBusy(false);
    if (r.ok) return;
    setCode(''); setShake(true); window.setTimeout(() => setShake(false), 450);
    if (r.wiped) { setMsg('Too many wrong tries. The passcode was removed. Sign in again.'); await signOut(); wipeLock(); return; }
    if (r.wait > 0) { setWait(r.wait); setMsg('Too many wrong tries.'); } else setMsg('Wrong passcode. ' + r.left + ' tries left.');
  }, [signOut]);

  const press = useCallback((k: string) => {
    if (busy || wait > 0) return;
    if (k === 'del') { setCode((c) => c.slice(0, -1)); return; }
    if (live.current.length >= d.len) return;
    const next = live.current + k;
    setCode(next);
    if (next.length === d.len) void submit(next);
  }, [busy, wait, d.len, submit]);

  useEffect(() => {
    const on = (e: KeyboardEvent): void => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [press]);

  const forgot = async (): Promise<void> => { await signOut(); wipeLock(); };

  return (
    <div className="lk" role="dialog" aria-modal="true" aria-label="Enter your passcode">
      <div className="lk-card yk-waves">
        <img className="lk-logo" src="/yaks-logo-sm.png" alt="Yaks Trading Flow" width={72} height={68} />
        <h1 className="lk-title"><LockKeyhole size={18} aria-hidden="true" /> Enter your passcode</h1>
        <div className={'lk-dots' + (shake ? ' is-shake' : '')} aria-hidden="true">
          {Array.from({ length: d.len }, (_, i) => <i key={i} className={i < code.length ? 'is-on' : ''} />)}
        </div>
        <p className="lk-msg" role="status" aria-live="polite">{wait > 0 ? msg + ' Try again in ' + Math.ceil(wait / 1000) + ' s.' : msg || '\u00A0'}</p>
        <div className="lk-pad">
          {KEYS.map((k, i) => k === '' ? <span key={i} /> : (
            <button key={i} type="button" className="lk-key" disabled={busy || wait > 0} aria-label={k === 'del' ? 'Delete' : k} onClick={() => press(k)}>
              {k === 'del' ? <Delete size={22} aria-hidden="true" /> : k}
            </button>
          ))}
        </div>
        {!ask ? (
          <button type="button" className="lk-link" onClick={() => setAsk(true)}>Forgot passcode?</button>
        ) : (
          <div className="lk-ask" role="alertdialog" aria-label="Forgot passcode">
            <p>This signs you out and removes the passcode. You will sign in again with your email, password and two-step code.</p>
            <div className="yk-actions">
              <button type="button" className="yk-btn" onClick={() => { void forgot(); }}>Sign out and remove</button>
              <button type="button" className="yk-ghost" onClick={() => setAsk(false)}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
// yk-eof
