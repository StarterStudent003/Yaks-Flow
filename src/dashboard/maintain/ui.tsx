import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label}
      className={'mt-switch' + (checked ? ' is-on' : '')} onClick={() => onChange(!checked)}><i aria-hidden="true" /></button>
  );
}

/** A button that needs a second tap within 4 seconds. Nothing risky happens on one tap. */
export function Confirm({ label, again, onYes, danger, disabled }: { label: string; again: string; onYes: () => void; danger?: boolean; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  const t = useRef(0);
  useEffect(() => () => window.clearTimeout(t.current), []);
  return (
    <button type="button" disabled={disabled} className={'mt-btn ' + (danger ? 'is-danger' : 'is-ghost') + (armed ? ' is-armed' : '')}
      onClick={() => {
        if (!armed) { setArmed(true); window.clearTimeout(t.current); t.current = window.setTimeout(() => setArmed(false), 4000); return; }
        window.clearTimeout(t.current); setArmed(false); onYes();
      }}>{armed ? again : label}</button>
  );
}

export type Note = { kind: 'ok' | 'err'; text: string } | null;
export function NoteBar({ note }: { note: Note }) {
  if (!note) return null;
  return <div className={'mt-note is-' + note.kind} role={note.kind === 'err' ? 'alert' : 'status'}>{note.text}</div>;
}

export function Panel({ title, sub, children, actions }: { title: string; sub?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="mt-panel">
      <header className="mt-ph"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{actions && <div className="mt-pa">{actions}</div>}</header>
      {children}
    </section>
  );
}

export async function copyText(s: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch { return false; }
}
// yk-eof
