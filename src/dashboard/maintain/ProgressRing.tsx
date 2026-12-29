import './progress-ring.css';

/** One loading look for the whole maintenance area. Give `value` (0 to 100) for a filling ring, leave it out for a turning one. */
export default function ProgressRing({ value, label = 'Loading', size = 44 }: { value?: number; label?: string; size?: number }) {
  const r = 18, c = 2 * Math.PI * r;
  const known = typeof value === 'number' && Number.isFinite(value);
  const v = known ? Math.max(0, Math.min(100, value as number)) : 28;
  return (
    <div className="mt-ring" role="status" aria-live="polite" style={{ ['--s' as string]: size + 'px' }}>
      <svg className={known ? '' : 'is-spin'} viewBox="0 0 44 44" width={size} height={size} aria-hidden="true">
        <circle className="mt-ring-bg" cx="22" cy="22" r={r} />
        <circle className="mt-ring-fg" cx="22" cy="22" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
      </svg>
      <span>{known ? Math.round(v) + '%' : label}</span>
    </div>
  );
}
// yk-eof
