import { useEffect, useState } from 'react';
import { FingerprintPattern, LockKeyhole } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Field, Pill, Seg, Switch } from '../kit';
import { buzz, setHaptic, useHaptic } from '../haptic';
import { bioInfo, bioVerify } from './bio';
import type { BioInfo } from './bio';
import { AFTER_LABEL, lock, lockNow, requireCurrent, setAfter, setBio, setPasscode, wipeLock } from './store';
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
  const [bi, setBi] = useState<BioInfo | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const hap = useHaptic();
  useEffect(() => { let on = true; void bioInfo().then((i) => { if (on) setBi(i); }); return () => { on = false; }; }, [d.on]);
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

  const toggleBio = async (on: boolean): Promise<void> => {
    setMsg(null);
    if (!on) { setBio(false); buzz('tap'); return; }
    const i = await bioInfo();
    setBi(i);
    if (i.state !== 'ready') { buzz('fail'); setMsg({ ok: false, text: i.text }); return; }
    setBioBusy(true);
    const r = await bioVerify('Confirm your ' + i.label.toLowerCase() + ' to turn this on');
    setBioBusy(false);
    if (!r.ok) { buzz('fail'); if (r.kind !== 'cancel') setMsg({ ok: false, text: r.message }); return; }
    setBio(true); buzz('ok'); setMsg({ ok: true, text: i.label + ' unlock is on.' });
  };
  const testBio = async (): Promise<void> => {
    setMsg(null); setBioBusy(true);
    const r = await bioVerify('Test your ' + (bi?.label ?? 'fingerprint').toLowerCase());
    setBioBusy(false);
    if (r.ok) { buzz('ok'); setMsg({ ok: true, text: 'It works. The phone recognised you.' }); return; }
    if (r.kind !== 'cancel') { buzz('fail'); setMsg({ ok: false, text: r.message }); }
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
      {d.on && mode === 'idle' && (
        <div className="pc-bio">
          <h4 className="sm-h"><FingerprintPattern size={16} aria-hidden="true" /> {bi?.label ?? 'Fingerprint'} unlock</h4>
          <div className="pc-row">
            {bi?.state === 'ready' ? <Pill tone="ok">Ready on this phone</Pill> : <Pill tone="warn">{bi?.state === 'none-enrolled' ? 'No fingerprint saved' : bi?.state === 'web' ? 'Android app only' : 'Not available'}</Pill>}
            {d.bio && <Pill tone="ok">On</Pill>}
          </div>
          <Switch checked={d.bio} onChange={(v) => { void toggleBio(v); }} label={'Unlock with ' + (bi?.label ?? 'fingerprint').toLowerCase()}
            hint={bi && bi.state !== 'ready' ? bi.text : 'The lock screen asks for your finger first. Your passcode always works too.'} />
          {d.bio && <div className="pc-row"><button type="button" className="yk-ghost" disabled={bioBusy} onClick={() => { void testBio(); }}>Test {bi?.label.toLowerCase() ?? 'fingerprint'}</button></div>}
          <p className="yk-fhint">The fingerprint only opens this lock on a phone where you are already signed in. It never replaces your email, password or two-step code, and it cannot approve any payment or trade.</p>
        </div>
      )}
      <div className="pc-bio">
        <Switch checked={hap} onChange={(v) => { setHaptic(v); if (v) buzz('ok'); }} label="Vibration feedback" hint="A short buzz for keys, a matched finger and a wrong try." />
        {hap && <div className="pc-row"><button type="button" className="yk-ghost" onClick={() => buzz('ok')}>Test vibration</button><button type="button" className="yk-ghost" onClick={() => buzz('fail')}>Test warning buzz</button></div>}
      </div>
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
