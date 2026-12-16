/** Small charts drawn only from real entries. */
export function LineChart({ points, label }: { points: { date: string; value: number }[]; label: string }) {
  if (points.length < 2) return <div className="yk-empty"><span>The curve appears after two or more entries.</span></div>;
  const W = 600; const H = 180; const P = 8;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals); const max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i: number): number => P + (i / (points.length - 1)) * (W - 2 * P);
  const y = (v: number): number => H - P - ((v - min) / span) * (H - 2 * P);
  const d = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.value).toFixed(1)).join(' ');
  const area = d + ' L' + x(points.length - 1).toFixed(1) + ' ' + (H - P) + ' L' + P + ' ' + (H - P) + ' Z';
  return (
    <svg className="fin-line" viewBox={'0 0 ' + W + ' ' + H} role="img" aria-label={label} preserveAspectRatio="none">
      <defs><linearGradient id="finfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7544A8" stopOpacity=".28" /><stop offset="1" stopColor="#3DDCF5" stopOpacity="0" /></linearGradient></defs>
      <path d={area} fill="url(#finfill)" />
      <path d={d} fill="none" stroke="#7544A8" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Meter({ label, value, of, tone }: { label: string; value: string; of: number; tone: 'ok' | 'warn' | 'bad' }) {
  const pct = Math.max(0, Math.min(100, Math.round(of * 100)));
  return (
    <div className="pf-bar">
      <div className="pf-bar-top"><span>{label}</span><strong>{value}</strong></div>
      <div className="pf-track" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i className={'is-' + tone} style={{ width: pct + '%' }} /></div>
    </div>
  );
}
// yk-eof
