/** Candles as parallel arrays: fast for thousands of bars. t is the OPEN time in milliseconds. */
export interface Candles { t: number[]; o: number[]; h: number[]; l: number[]; c: number[] }

export const emptyCandles = (): Candles => ({ t: [], o: [], h: [], l: [], c: [] });

/** Exponential moving average. NaN until it has enough bars. */
export function ema(v: number[], n: number): number[] {
  const out: number[] = new Array<number>(v.length).fill(NaN);
  if (v.length < n) return out;
  const k = 2 / (n + 1);
  let s = 0;
  for (let i = 0; i < n; i++) s += v[i];
  let p = s / n;
  out[n - 1] = p;
  for (let i = n; i < v.length; i++) { p = v[i] * k + p * (1 - k); out[i] = p; }
  return out;
}

/** Wilder's RSI. */
export function rsi(c: number[], n = 14): number[] {
  const out: number[] = new Array<number>(c.length).fill(NaN);
  if (c.length <= n) return out;
  let g = 0;
  let l = 0;
  for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d >= 0) g += d; else l -= d; }
  g /= n; l /= n;
  out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = n + 1; i < c.length; i++) {
    const d = c[i] - c[i - 1];
    g = (g * (n - 1) + (d > 0 ? d : 0)) / n;
    l = (l * (n - 1) + (d < 0 ? -d : 0)) / n;
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}

/** Wilder's average true range: how far gold normally moves in one bar. */
export function atr(h: number[], l: number[], c: number[], n = 14): number[] {
  const out: number[] = new Array<number>(c.length).fill(NaN);
  if (c.length <= n) return out;
  const tr = (i: number): number => Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  let a = 0;
  for (let i = 1; i <= n; i++) a += tr(i);
  a /= n;
  out[n] = a;
  for (let i = n + 1; i < c.length; i++) { a = (a * (n - 1) + tr(i)) / n; out[i] = a; }
  return out;
}

/**
 * Swing highs and lows (fractals). A pivot at bar i needs k bars after it to be confirmed,
 * so it is only usable from bar i+k on. That keeps tests honest: no peeking at the future.
 */
export function pivots(h: number[], l: number[], k = 3): { hi: (number | null)[]; lo: (number | null)[] } {
  const hi: (number | null)[] = new Array<number | null>(h.length).fill(null);
  const lo: (number | null)[] = new Array<number | null>(h.length).fill(null);
  for (let i = k; i < h.length - k; i++) {
    let isH = true;
    let isL = true;
    for (let j = 1; j <= k; j++) {
      if (h[i] <= h[i - j] || h[i] < h[i + j]) isH = false;
      if (l[i] >= l[i - j] || l[i] > l[i + j]) isL = false;
      if (!isH && !isL) break;
    }
    if (isH) hi[i] = h[i];
    if (isL) lo[i] = l[i];
  }
  return { hi, lo };
}

/** Joins smaller bars into bigger ones, aligned to the clock (a 4 hour bar starts at 00, 04, 08 UTC...). */
export function aggregate(c: Candles, ms: number): Candles {
  const out = emptyCandles();
  let cur = -1;
  for (let i = 0; i < c.t.length; i++) {
    const b = Math.floor(c.t[i] / ms) * ms;
    if (b !== cur) {
      cur = b;
      out.t.push(b); out.o.push(c.o[i]); out.h.push(c.h[i]); out.l.push(c.l[i]); out.c.push(c.c[i]);
    } else {
      const j = out.t.length - 1;
      if (c.h[i] > out.h[j]) out.h[j] = c.h[i];
      if (c.l[i] < out.l[j]) out.l[j] = c.l[i];
      out.c[j] = c.c[i];
    }
  }
  return out;
}

/** Drops the bar still forming, so signals use closed bars only. */
export function closedOnly(c: Candles, ms: number, now: number): Candles {
  let n = c.t.length;
  while (n > 0 && c.t[n - 1] + ms > now) n--;
  return { t: c.t.slice(0, n), o: c.o.slice(0, n), h: c.h.slice(0, n), l: c.l.slice(0, n), c: c.c.slice(0, n) };
}

/** Keeps only well-formed bars, in time order. Anything with a missing or impossible price is skipped. */
export function clean(c: Candles): Candles {
  const out = emptyCandles();
  let last = -Infinity;
  for (let i = 0; i < c.t.length; i++) {
    const o = c.o[i]; const h = c.h[i]; const l = c.l[i]; const cl = c.c[i];
    if (![o, h, l, cl].every((x) => Number.isFinite(x) && x > 0) || h < l || h < Math.max(o, cl) - 1e-9 || l > Math.min(o, cl) + 1e-9) continue;
    if (!Number.isFinite(c.t[i]) || c.t[i] <= last) continue;
    last = c.t[i];
    out.t.push(c.t[i]); out.o.push(o); out.h.push(h); out.l.push(l); out.c.push(cl);
  }
  return out;
}
// yk-eof
