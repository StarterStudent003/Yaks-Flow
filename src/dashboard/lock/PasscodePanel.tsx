import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Field, Pill, Seg } from '../kit';
import { AFTER_LABEL, lock, lockNow, requireCurrent, setAfter, setPasscode, wipeLock } from './store';
import type { After } from './store';
import './lock.css';

type Mode = 'idle' | 'set' | 'change' | 'off';
const AFTERS = (Object.keys(AFTER_LABEL) as After[]).map((k) => ({ value: k, label: AFTER_LABEL[k] }));

export default function PasscodePanel() {
  const { user } = useAuth();
  const d = lock.use();
  const [mode, setMode] = useState<Mode>('idle');
  const [len, setLen] = useState<'4' | '6'>('6');
  const [cur, setCur] = useState('');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const reset = (): void => { setMode('idle'); setCur(''); setA(''); setB(''); };
  const digits = (v: string, n: number): string => v.replace(/\D/g, '').slice(0, n);
  const n = d.on ? d.len : Number(len);

  const save = async (): Promise<void> => {
    setBusy(true); setMsg(null);
    if (mode === 'change' || mode === 'off') {
      const r = await requireCurrent(cur);
      if (!r.ok) { setMsg({ ok: false, text: r.error }); setBusy(false); return; }
    }
    if (mode === 'off') { wipeLock(); reset(); setMsg({ ok: true, text: 'Passcode removed.' }); setBusy(false); return; }
    const r = await setPasscode(user?.id ?? '', a, b, (mode === 'change' ? d.len : Number(len)) as 4 | 6, d.on ? d.after : 'now');
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    reset(); setMsg({ ok: true, text: mode === 'change' ? 'Passcode changed.' : 'Passcode is on. The app will ask for it when you come back.' });
  };

  const field = (label: string, v: string, set: (s: string) => void, id: string) => (
    <Field label={label}>
      <input id={id} className="yk-in pc-in" type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={n} value={v} onChange={(e) => set(digits(e.target.value, n))} aria-label={label} />
    </Field>
  );

  return (
    <div className="pc" aria-label="App passcode">
      <h3 className="sm-h"><LockKeyhole size={16} aria-hidden="true" /> App passcode</h3>
      <p className="yk-fhint">A short code that opens the app on this phone. Signing in still needs your email, password and two-step code. The code only unlocks a session that is already signed in.</p>
      <div className="pc-row">{d.on ? <Pill tone="ok">On · {d.len} digits</Pill> : <Pill tone="warn">Off</Pill>}</div>
      {mode === 'idle' && (
        <div className="pc-row">
          {!d.on && <button type="button" className="yk-btn" onClick={() => { setMsg(null); setMode('set'); }}>Set a passcode</button>}
          {d.on && <button type="button" className="yk-ghost" onClick={lockNow}>Lock now</button>}
          {d.on && <button type="button" className="yk-ghost" onClick={() => { setMsg(null); setMode('change'); }}>Change passcode</button>}
          {d.on && <button type="button" className="yk-ghost is-danger" onClick={() => { setMsg(null); setMode('off'); }}>Turn off</button>}
        </div>
      )}
      {d.on && mode === 'idle' && (
        <Field label="Ask for it again">
          <Seg<After> label="Ask for the passcode" value={d.after} options={AFTERS} onChange={setAfter} />
        </Field>
      )}
      {mode === 'set' && (
        <Field label="Length">
          <Seg<'4' | '6'> label="Passcode length" value={len} options={[{ value: '4', label: '4 digits' }, { value: '6', label: '6 digits (stronger)' }]} onChange={(v) => { setLen(v); setA(''); setB(''); }} />
        </Field>
      )}
      {(mode === 'change' || mode === 'off') && field('Current passcode', cur, setCur, 'pc-cur')}
      {(mode === 'set' || mode === 'change') && field('New passcode', a, setA, 'pc-a')}
      {(mode === 'set' || mode === 'change') && field('Type it again', b, setB, 'pc-b')}
      {mode !== 'idle' && (
        <div className="pc-row">
          <button type="button" className="yk-btn" disabled={busy || (mode !== 'off' && (a.length !== n || b.length !== n)) || (mode !== 'set' && cur.length !== n)} onClick={() => { void save(); }}>{mode === 'off' ? 'Turn off' : 'Save passcode'}</button>
          <button type="button" className="yk-ghost" onClick={reset}>Cancel</button>
        </div>
      )}
      {msg && <span className={msg.ok ? 'yk-okmsg' : 'yk-errmsg'} role="status">{msg.text}</span>}
      <p className="yk-fhint">Three wrong tries make you wait, and the wait grows. Ten wrong tries remove the passcode and sign you out. Forgot it? Choose Forgot passcode on the lock screen and sign in again.</p>
    </div>
  );
}
// yk-eof
