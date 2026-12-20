import { ACCENT_HEX, BIAS_HEX } from './types';
import type { Accent, Bias } from './types';
import { avatarSpec } from './avatar';

/** The analysis' profile icon: both currencies, a ring in the analysis colour and a small bias dot. */
export default function PairAvatar({ pair, accent, bias, size = 48 }: { pair: string; accent: Accent; bias?: Bias; size?: number }) {
  const s = avatarSpec(pair);
  const id = 'pa' + pair + accent;
  return (
    <svg className="ac-avatar" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={pair.slice(0, 3) + ' ' + pair.slice(3)} focusable="false">
      <defs><clipPath id={id}><circle cx="32" cy="32" r="26" /></clipPath></defs>
      <circle cx="32" cy="32" r="30" fill="none" stroke={ACCENT_HEX[accent]} strokeWidth="4" />
      <g clipPath={'url(#' + id + ')'}>
        <rect width="64" height="64" fill={s.a} />
        <polygon points="64,0 64,64 0,64" fill={s.b} />
      </g>
      <text x="22" y="29" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" fontFamily="system-ui,sans-serif">{s.ta}</text>
      <text x="42" y="47" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" fontFamily="system-ui,sans-serif">{s.tb}</text>
      {bias && <circle cx="52" cy="12" r="7" fill={BIAS_HEX[bias]} stroke="#fff" strokeWidth="2.5" />}
    </svg>
  );
}
// yk-eof
