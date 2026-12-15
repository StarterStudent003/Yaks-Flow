import type { ReactNode } from 'react';

export function Field({ label, children, hint, wide }: { label: string; children: ReactNode; hint?: string; wide?: boolean }) {
  return (
    <label className={'ds-field' + (wide ? ' is-wide' : '')}>
      <span className="ds-label">{label}</span>
      {children}
      {hint && <small className="ds-hint">{hint}</small>}
    </label>
  );
}

export function Seg<T extends string>({ value, options, onChange, label, disabled }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; disabled?: boolean;
}) {
  return (
    <div className="ds-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className={value === o.value ? 'is-on' : ''} aria-pressed={value === o.value}
          disabled={disabled} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
// yk-eof
