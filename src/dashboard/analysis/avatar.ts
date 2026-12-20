/** One colour per currency: the analysis avatar is split in two, like a coin showing both sides of the pair. */
const CUR: Record<string, string> = { USD: '#2E7D4F', EUR: '#2F5BBA', GBP: '#8A2F7A', JPY: '#C8192E', CHF: '#D94040', AUD: '#0F8F8F', NZD: '#3A3A4A', CAD: '#B8361F', XAU: '#C99700', XAG: '#8A8FA0' };
export interface AvatarSpec { a: string; b: string; ta: string; tb: string }
export function avatarSpec(pair: string): AvatarSpec {
  const x = pair.slice(0, 3).toUpperCase(); const y = pair.slice(3, 6).toUpperCase();
  return { a: CUR[x] ?? '#5B4B8A', b: CUR[y] ?? '#3B3F55', ta: x, tb: y };
}
// yk-eof
