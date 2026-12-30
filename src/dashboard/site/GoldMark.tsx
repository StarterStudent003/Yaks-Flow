/** Three gold bars stacked, the look of the gold market (XAU/USD). Drawn here so it works offline and never needs an image. */
export default function GoldMark({ size = 96, className = '', title }: { size?: number; className?: string; title?: string }) {
  const bar = (x: number, y: number, k: string) => (
    <g key={k}>
      <polygon points={`${x + 7},${y} ${x + 45},${y} ${x + 52},${y + 26} ${x},${y + 26}`} fill="url(#ykGoldA)" stroke="#6e5222" strokeWidth="1" strokeLinejoin="round" />
      <polygon points={`${x + 7},${y} ${x + 45},${y} ${x + 48},${y + 9} ${x + 4},${y + 9}`} fill="url(#ykGoldB)" />
      <polygon points={`${x + 12},${y + 14} ${x + 40},${y + 14} ${x + 42},${y + 21} ${x + 10},${y + 21}`} fill="rgba(110,76,10,.22)" />
    </g>
  );
  return (
    <svg className={className} width={size} height={size * 0.78} viewBox="0 0 120 94" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <linearGradient id="ykGoldA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EBD8B0" /><stop offset=".5" stopColor="#C9A25E" /><stop offset="1" stopColor="#8F6A2F" /></linearGradient>
        <linearGradient id="ykGoldB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F3E6C4" /><stop offset="1" stopColor="#D8B878" /></linearGradient>
      </defs>
      {bar(6, 62, 'l')}{bar(62, 62, 'r')}{bar(34, 33, 't')}
    </svg>
  );
}
// yk-eof
