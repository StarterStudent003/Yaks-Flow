export type VoiceAction =
  | { type: 'go'; to: string; label: string }
  | { type: 'privacy' }
  | { type: 'hideBalances' }
  | { type: 'refuse'; why: string };

const ROUTES: { words: string[]; to: string; label: string }[] = [
  { words: ['daily setup', 'new setup', 'setup center', 'setup centre', 'setups', 'setup'], to: '/dashboard/daily-setup', label: 'Daily Setup' },
  { words: ['analysis perfecta', 'perfecta', 'analysis'], to: '/dashboard/analysis-perfecta', label: 'Analysis Perfecta' },
  { words: ['trading accounts', 'my accounts', 'finance', 'accounts', 'money'], to: '/dashboard/finance', label: 'Finance' },
  { words: ['trade journal', 'trading journal', 'journal', 'my trades'], to: '/dashboard/trade-journal', label: 'Trade Journal' },
  { words: ['risk management', 'risk'], to: '/dashboard/risk-management', label: 'Risk' },
  { words: ['reports', 'report', 'performance'], to: '/dashboard/reports', label: 'Reports' },
  { words: ['economic calendar', 'calendar', 'market intelligence', 'market'], to: '/dashboard/market-intelligence?tab=calendar', label: 'Market calendar' },
  { words: ['tasks', 'task', 'discipline', 'checklist'], to: '/dashboard/tasks', label: 'Tasks' },
  { words: ['forum', 'chat', 'messages'], to: '/dashboard/forum', label: 'Forum' },
  { words: ['notifications', 'notification', 'alerts'], to: '/dashboard/notifications', label: 'Notifications' },
  { words: ['settings', 'setting'], to: '/dashboard/settings', label: 'Settings' },
  { words: ['overview', 'dashboard', 'home'], to: '/dashboard', label: 'Overview' },
];

const clean = (t: string): string => t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const has = (t: string, w: string): boolean => (' ' + t + ' ').includes(' ' + w + ' ');

/**
 * Turns what was said into one safe action. Voice only moves around the app and hides things.
 * It never reveals balances, and never saves, sends, moves or deletes anything.
 */
export function parseCommand(said: string): VoiceAction | null {
  const t = clean(said);
  if (!t) return null;
  const money = ['balance', 'balances', 'amounts', 'amount', 'money'].some((w) => has(t, w));
  if (money && (has(t, 'hide') || has(t, 'mask') || has(t, 'cover'))) return { type: 'hideBalances' };
  if ((has(t, 'hide') || has(t, 'cover') || has(t, 'blur')) && (has(t, 'screen') || has(t, 'privacy') || has(t, 'everything'))) return { type: 'privacy' };
  if (t === 'privacy' || t === 'privacy mode') return { type: 'privacy' };
  if (money && (has(t, 'show') || has(t, 'reveal') || has(t, 'unhide'))) return { type: 'refuse', why: 'To show amounts again, turn off Hide balances in Settings, Smart.' };
  if (['delete', 'remove', 'send', 'transfer', 'withdraw', 'deposit', 'pay', 'buy', 'sell', 'close trade'].some((w) => has(t, w))) return { type: 'refuse', why: 'Voice commands only open pages and hide the screen.' };
  for (const r of ROUTES) if (r.words.some((w) => has(t, w))) return { type: 'go', to: r.to, label: r.label };
  return null;
}
// yk-eof
