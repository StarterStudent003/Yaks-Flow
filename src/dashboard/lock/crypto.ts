const enc = new TextEncoder();
const b64 = (u: Uint8Array): string => { let s = ''; u.forEach((c) => { s += String.fromCharCode(c); }); return btoa(s); };
const unb64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const ITER = 150000;
export const newSalt = (): string => b64(crypto.getRandomValues(new Uint8Array(16)));

/** A slow, salted hash of the passcode. The passcode itself is never stored, and the hash only fits this account. */
export async function derive(code: string, uid: string, salt: string, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(code + '|' + uid), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: iter }, key, 256);
  return b64(new Uint8Array(bits));
}

/** Compares without stopping at the first difference. */
export function same(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

/** Rejects codes that are too easy to guess. */
export function weak(code: string): boolean {
  if (/^(\d)\1+$/.test(code)) return true;
  const d = code.split('').map(Number);
  const up = d.every((x, i) => i === 0 || x === (d[i - 1] + 1) % 10);
  const down = d.every((x, i) => i === 0 || x === (d[i - 1] + 9) % 10);
  return up || down || code === '1212' || code === '2580' || code === '121212';
}
// yk-eof
