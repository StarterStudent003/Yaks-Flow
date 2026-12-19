export interface NewsLite { title: string; currency: string; at: number; impact: string; forecast: string; previous: string }
export interface AlertLite { title: string; body: string; read: boolean }

const squash = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** What is on the screen, as plain sentences. Short UI words and buttons are skipped. */
export function pageText(raw: string): string {
  const lines = raw.split(/\n+/).map(squash).filter((l) => l.length >= 4 && !/^[\d\W]+$/.test(l));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of lines) { if (seen.has(l)) continue; seen.add(l); out.push(l.replace(/[.!?]+$/, '')); }
  return out.join('. ').slice(0, 1200);
}

function when(ms: number): string {
  const m = Math.round(ms / 60000);
  if (m <= 0) return 'now';
  if (m < 60) return 'in ' + m + (m === 1 ? ' minute' : ' minutes');
  const h = Math.floor(m / 60);
  return 'in ' + h + (h === 1 ? ' hour' : ' hours') + (m % 60 ? ' ' + (m % 60) + ' minutes' : '');
}

/** The next big events, read in order. Only what the feed really says: nothing is guessed. */
export function newsText(events: NewsLite[], now: number): string {
  if (events.length === 0) return 'The news list is empty. Open the News page once so it can load.';
  const up = events.filter((e) => e.at >= now - 10 * 60000 && (e.impact === 'high' || e.impact === 'medium')).sort((a, b) => a.at - b.at);
  const high = up.filter((e) => e.impact === 'high');
  const pick = (high.length > 0 ? high : up).slice(0, 4);
  if (pick.length === 0) return 'There is no high or medium impact news left on the feed.';
  const parts = pick.map((e) => {
    const bits = [e.currency + ' ' + e.title, when(e.at - now)];
    if (e.forecast) bits.push('forecast ' + e.forecast);
    if (e.previous) bits.push('previous ' + e.previous);
    return bits.join(', ');
  });
  return (high.length > 0 ? 'High impact news ahead. ' : 'Medium impact news ahead. ') + parts.join('. Then ') + '.';
}

export function alertsText(list: AlertLite[]): string {
  const un = list.filter((a) => !a.read);
  if (un.length === 0) return 'You have no unread notifications.';
  const top = un.slice(0, 5).map((a, i) => (i + 1) + '. ' + squash(a.title) + (a.body ? '. ' + squash(a.body).slice(0, 120) : ''));
  return 'You have ' + un.length + ' unread notification' + (un.length === 1 ? '' : 's') + '. ' + top.join('. ') + '.';
}

export interface ChatLine { who: string; text: string }
export function chatText(lines: ChatLine[]): string {
  const l = lines.filter((x) => x.text !== '').slice(-6);
  if (l.length === 0) return 'There are no messages on screen. Open a chat first, then ask me to read the messages.';
  return 'Last ' + l.length + ' message' + (l.length === 1 ? '' : 's') + '. ' + l.map((x) => x.who + ' said: ' + squash(x.text).slice(0, 200)).join('. ') + '.';
}
// yk-eof
