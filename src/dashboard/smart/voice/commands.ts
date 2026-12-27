import { PRESETS, getFavourite } from '../../live/presets';

export type ReadWhat = 'page' | 'news' | 'notifications' | 'forum' | 'stop';
export type VoiceAction =
  | { type: 'go'; to: string; label: string }
  | { type: 'chart'; pair: string | null }
  | { type: 'read'; what: ReadWhat }
  | { type: 'app'; name: string }
  | { type: 'live'; ref: string; name: string }
  | { type: 'liveClose' }
  | { type: 'back' }
  | { type: 'lock' }
  | { type: 'privacy' }
  | { type: 'hideBalances' }
  | { type: 'refuse'; why: string };

const ROUTES: { words: string[]; to: string; label: string }[] = [
  { words: ['daily setup', 'new setup', 'setup center', 'setup centre', 'setups', 'setup'], to: '/dashboard/daily-setup', label: 'Daily Setup' },
  { words: ['last option', 'gold engine'], to: '/dashboard/analysis-perfecta?tab=last', label: 'Last Option' },
  { words: ['analysis perfecta', 'perfecta', 'analysis'], to: '/dashboard/analysis-perfecta', label: 'Analysis Perfecta' },
  { words: ['apps', 'my apps', 'applications'], to: '/dashboard/finance?tab=apps', label: 'Apps' },
  { words: ['trading accounts', 'my accounts', 'finance', 'accounts', 'money'], to: '/dashboard/finance', label: 'Finance' },
  { words: ['trade journal', 'trading journal', 'journal', 'my trades'], to: '/dashboard/trade-journal', label: 'Trade Journal' },
  { words: ['risk management', 'risk'], to: '/dashboard/risk-management', label: 'Risk' },
  { words: ['reports', 'report', 'performance'], to: '/dashboard/reports', label: 'Reports' },
  { words: ['economic news', 'news page', 'news'], to: '/dashboard/news', label: 'News' },
  { words: ['economic calendar', 'calendar', 'market intelligence', 'market'], to: '/dashboard/market-intelligence?tab=calendar', label: 'Market calendar' },
  { words: ['tasks', 'task', 'discipline', 'checklist'], to: '/dashboard/tasks', label: 'Tasks' },
  { words: ['forum', 'chat', 'chats', 'messages'], to: '/dashboard/forum', label: 'Forum' },
  { words: ['notifications', 'notification', 'alerts'], to: '/dashboard/notifications', label: 'Notifications' },
  { words: ['settings', 'setting'], to: '/dashboard/settings', label: 'Settings' },
  { words: ['overview', 'dashboard', 'home'], to: '/dashboard', label: 'Overview' },
];

const LIVE_WORDS: [string[], string][] = [
  [['bloomberg', 'bloomberg tv'], 'UCIALMKvObZNtJ6AmdCLP7Lg'],
  [['cnbc'], 'UCrp_UI8XtuYfpiqluWLD7Lw'],
  [['yahoo finance', 'yahoo'], 'UCEAZeUIeJs0IjQiqTCdVSIg'],
  [['sky news', 'sky'], 'UCoMdktPbSTixAyNGwb-UYkQ'],
  [['al jazeera', 'jazeera'], 'UCNye-wNBqNL5ZzHSJj3l8Bg'],
  [['dw news', 'd w news', 'dw'], 'UCknLrEdhRCp1aegoMqRaCZg'],
  [['france 24', 'france'], 'UCdTyuXgmJkG_O8_75eqej-w'],
  [['nbc news', 'nbc'], 'UCeY0bbntWzzVIaj2z3QigXg'],
];

const PAIR_WORDS: [string[], string][] = [
  [['gold', 'xau', 'xauusd', 'x a u'], 'XAUUSD'],
  [['euro', 'eurusd', 'fiber'], 'EURUSD'],
  [['pound', 'cable', 'gbpusd'], 'GBPUSD'],
  [['gbpjpy', 'guppy'], 'GBPJPY'],
  [['yen', 'usdjpy'], 'USDJPY'],
  [['aussie', 'audusd'], 'AUDUSD'],
];

const clean = (t: string): string => t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const has = (t: string, w: string): boolean => (' ' + t + ' ').includes(' ' + w + ' ');
const norm = (t: string): string => t.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Turns what was said into one safe action. Voice can open things, read things aloud and hide things.
 * It never reveals balances, and never saves, sends, moves, buys, sells or deletes anything.
 */
export function parseCommand(said: string, apps: string[] = []): VoiceAction | null {
  const t = clean(said);
  if (!t) return null;
  const money = ['balance', 'balances', 'amounts', 'amount', 'money'].some((w) => has(t, w));
  if (money && (has(t, 'hide') || has(t, 'mask') || has(t, 'cover'))) return { type: 'hideBalances' };
  if ((has(t, 'hide') || has(t, 'cover') || has(t, 'blur')) && (has(t, 'screen') || has(t, 'privacy') || has(t, 'everything'))) return { type: 'privacy' };
  if (t === 'privacy' || t === 'privacy mode') return { type: 'privacy' };
  if (money && (has(t, 'show') || has(t, 'reveal') || has(t, 'unhide'))) return { type: 'refuse', why: 'To show amounts again, turn off Hide balances in Settings, Smart.' };
  if (['delete', 'remove', 'send', 'transfer', 'withdraw', 'deposit', 'pay', 'buy', 'sell', 'close trade', 'place trade', 'execute'].some((w) => has(t, w))) return { type: 'refuse', why: 'Voice commands only open things, read things and hide things. Do money and trade actions by hand.' };

  const video = has(t, 'video') || has(t, 'stream') || has(t, 'tv') || has(t, 'television') || (has(t, 'live') && (has(t, 'news') || has(t, 'video')));
  if (video && (has(t, 'close') || has(t, 'stop') || has(t, 'hide') || has(t, 'off') || has(t, 'exit'))) return { type: 'liveClose' };
  const liveWord = (has(t, 'live') || has(t, 'watch') || has(t, 'play') || has(t, 'tv') || has(t, 'open') || has(t, 'show'));
  for (const [words, ref] of LIVE_WORDS) {
    if (words.some((w) => has(t, w)) && (liveWord || has(t, 'news') || t.split(' ').length <= 3)) {
      const p = PRESETS.find((x) => x.ref === ref);
      if (p) return { type: 'live', ref: p.ref, name: p.name };
    }
  }
  if (has(t, 'live') && (has(t, 'news') || has(t, 'tv') || has(t, 'video') || has(t, 'stream') || has(t, 'television')) || ((has(t, 'watch') || has(t, 'play')) && (has(t, 'news') || has(t, 'tv')))) {
    const p = PRESETS.find((x) => x.ref === getFavourite()) ?? PRESETS[0];
    return { type: 'live', ref: p.ref, name: p.name };
  }
  if (t === 'back' || t === 'go back' || t === 'previous page' || t === 'go to the previous page' || t === 'previous') return { type: 'back' };
  if (!has(t, 'unlock') && has(t, 'lock') && (has(t, 'app') || has(t, 'screen') || has(t, 'now') || t === 'lock')) return { type: 'lock' };
  if (t === 'stop' || t === 'quiet' || t === 'silence' || t === 'be quiet' || t === 'shut up' || ((has(t, 'stop') || has(t, 'cancel')) && (has(t, 'reading') || has(t, 'talking') || has(t, 'speaking')))) return { type: 'read', what: 'stop' };
  if (has(t, 'read') || has(t, 'tell me') || has(t, 'what is') || has(t, 'whats') || has(t, "what's")) {
    if (has(t, 'news') || has(t, 'calendar') || has(t, 'events')) return { type: 'read', what: 'news' };
    if (has(t, 'notifications') || has(t, 'notification') || has(t, 'alerts')) return { type: 'read', what: 'notifications' };
    if (has(t, 'forum') || has(t, 'chat') || has(t, 'messages') || has(t, 'message')) return { type: 'read', what: 'forum' };
    if (has(t, 'read')) return { type: 'read', what: 'page' };
  }
  if (has(t, 'news') && (has(t, 'next') || has(t, 'upcoming') || has(t, 'today'))) return { type: 'read', what: 'news' };

  if (has(t, 'chart') || has(t, 'charts')) {
    let pair: string | null = null;
    for (const [words, p] of PAIR_WORDS) if (words.some((w) => has(t, w))) { pair = p; break; }
    return { type: 'chart', pair };
  }
  for (const r of ROUTES) if (r.words.some((w) => has(t, w))) return { type: 'go', to: r.to, label: r.label };
  const m = /^(?:open|launch|start|go to|take me to)\s+(.+)$/.exec(t);
  if (m) {
    const want = norm(m[1].replace(/^(the|my)\s+/, ''));
    const hit = want.length >= 3 ? apps.find((a) => norm(a) === want) ?? apps.find((a) => norm(a).startsWith(want) || want.startsWith(norm(a))) : undefined;
    if (hit) return { type: 'app', name: hit };
  }
  return null;
}
// yk-eof
