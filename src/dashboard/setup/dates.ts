const p2 = (n: number): string => (n < 10 ? '0' + n : String(n));

export function toKey(d: Date): string {
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
}

export function fromKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function todayKey(): string { return toKey(new Date()); }

export function addDays(k: string, n: number): string {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function isWeekend(k: string): boolean {
  const w = fromKey(k).getDay();
  return w === 0 || w === 6;
}

export function stepTradingDay(k: string, dir: 1 | -1): string {
  let n = addDays(k, dir);
  while (isWeekend(n)) n = addDays(n, dir);
  return n;
}

export function weekDays(k: string): string[] {
  const dow = (fromKey(k).getDay() + 6) % 7;
  const monday = addDays(k, -dow);
  return [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
}

export function monthGrid(k: string): { label: string; cells: (string | null)[] } {
  const d = fromKey(k);
  const y = d.getFullYear();
  const m = d.getMonth();
  const lead = (new Date(y, m, 1, 12).getDay() + 6) % 7;
  const count = new Date(y, m + 1, 0, 12).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let i = 1; i <= count; i++) cells.push(toKey(new Date(y, m, i, 12)));
  while (cells.length % 7 !== 0) cells.push(null);
  return { label: d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), cells };
}

export function longLabel(k: string): string {
  return fromKey(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function shortDay(k: string): string {
  return fromKey(k).toLocaleDateString(undefined, { weekday: 'short' });
}

export function dayNum(k: string): number { return fromKey(k).getDate(); }
// yk-eof
