import type { Analysis, ConfirmedRecord, Setup, Settings } from '../setup/types';
import { num, validateSetup } from '../setup/calc';
import type { CheckResult, Level, RuleConfig, RuleState, Verdict } from './types';

export interface RuleDef {
  id: string;
  label: string;
  help: string;
  unit?: string;
  def?: string;
  fallback?: string;
  on: boolean;
  block: boolean;
}

export const RULES: RuleDef[] = [
  { id: 'levels', label: 'Entry, stop-loss and take-profit are valid', help: 'All three prices are set and sit on the correct side of the entry.', on: true, block: true },
  { id: 'rr', label: 'Minimum reward-to-risk', help: 'Reward divided by risk must reach this number.', unit: 'R', fallback: 'minRR', on: true, block: true },
  { id: 'risk', label: 'Maximum risk per trade', help: 'Risk percentage must not exceed this.', unit: '%', fallback: 'maxRisk', on: true, block: true },
  { id: 'stop', label: 'Minimum stop distance', help: 'A stop that is too tight sits inside normal price noise.', unit: 'pips', def: '5', on: true, block: false },
  { id: 'bias', label: 'Direction agrees with the day bias', help: 'A buy needs a bullish bias, a sell needs a bearish bias.', on: true, block: false },
  { id: 'rationale', label: 'Reasoning is written', help: 'The reason for the trade must be recorded, at least this many characters.', unit: 'characters', def: '20', on: true, block: true },
  { id: 'checks', label: 'Setup checklist ticked', help: 'How many of the 7 setup checks must be ticked.', unit: 'of 7', def: '5', on: true, block: false },
  { id: 'analysis', label: 'Day analysis ticked', help: 'How many of the 12 analysis items you marked present.', unit: 'of 12', def: '3', on: true, block: false },
  { id: 'frames', label: 'Higher and lower timeframe notes', help: 'Both timeframe notes are filled in for the day.', on: true, block: false },
  { id: 'news', label: 'News was checked', help: 'The news note for the day is filled in.', on: true, block: false },
  { id: 'shot', label: 'Screenshot attached', help: 'At least one chart screenshot is attached to the setup.', on: true, block: false },
  { id: 'visual', label: 'Visual check completed', help: 'You ticked the screenshot and level checks on this page.', on: true, block: false },
  { id: 'daily', label: 'Maximum confirmed setups per day', help: 'Guards against over-trading.', unit: 'setups', def: '3', on: true, block: false },
  { id: 'pair', label: 'Maximum confirmed setups per pair per day', help: 'Guards against repeating the same idea.', unit: 'setups', def: '2', on: true, block: false },
  { id: 'prop', label: 'Prop firm loss limits', help: 'Only used when a prop account is chosen: the stop-out loss must fit inside both remaining limits.', on: true, block: true },
];

export function defaultRules(): RuleConfig {
  const out: RuleConfig = {};
  RULES.forEach((r) => { out[r.id] = { on: r.on, block: r.block, value: r.def ?? '' }; });
  return out;
}

export function mergeRules(raw: unknown): RuleConfig {
  const base = defaultRules();
  if (typeof raw !== 'object' || raw === null) return base;
  const r = raw as Record<string, Partial<RuleState> | undefined>;
  RULES.forEach((d) => {
    const x = r[d.id];
    if (x && typeof x === 'object') {
      base[d.id] = {
        on: typeof x.on === 'boolean' ? x.on : base[d.id].on,
        block: typeof x.block === 'boolean' ? x.block : base[d.id].block,
        value: typeof x.value === 'string' ? x.value : base[d.id].value,
      };
    }
  });
  return base;
}

export interface PropLimits { label: string; currency: string; balance: number; dailyRemaining: number; totalRemaining: number; }

export interface EngineInput {
  record: ConfirmedRecord;
  analysis: Analysis | undefined;
  settings: Settings;
  rules: RuleConfig;
  daySetups: Setup[];
  prop: PropLimits | null;
  manual: Record<string, boolean>;
}

export interface Evaluation {
  checks: CheckResult[];
  score: number;
  verdict: Verdict;
  rr: number | null;
  riskPips: number | null;
  riskAmount: number | null;
  lots: number | null;
}

export const MANUAL_ITEMS: { id: string; label: string }[] = [
  { id: 'shots', label: 'The screenshot shows the setup I described' },
  { id: 'levels', label: 'Entry, stop-loss and take-profit on the chart match the numbers' },
  { id: 'news', label: 'I checked the live news calendar for this pair' },
];

const fmt = (n: number): string => (Math.round(n * 100) / 100).toString();

export function evaluate(inp: EngineInput): Evaluation {
  const { record, analysis, rules, daySetups, prop, manual } = inp;
  const s = record.setup;
  const settings: Settings = prop ? { ...inp.settings, balance: String(prop.balance), currency: prop.currency } : inp.settings;
  const bias = analysis?.bias ?? record.bias;
  const v = validateSetup(s, settings, bias);
  const m = v.metrics;
  const checks: CheckResult[] = [];

  const add = (id: string, ok: boolean, passText: string, failText: string, forceWarn = false): void => {
    const def = RULES.find((r) => r.id === id);
    const st = rules[id];
    if (!def || !st || !st.on) return;
    const level: Level = ok ? 'pass' : (st.block && !forceWarn ? 'fail' : 'warn');
    checks.push({ id, label: def.label, level, detail: ok ? passText : failText });
  };
  const limit = (id: string): number | null => {
    const def = RULES.find((r) => r.id === id);
    const st = rules[id];
    if (!def || !st) return null;
    if (st.value.trim() !== '') return num(st.value);
    if (def.fallback === 'minRR') return num(settings.minRR);
    if (def.fallback === 'maxRisk') return num(settings.maxRisk);
    return null;
  };

  const levelIssues = [...v.missing, ...v.errors].filter((x) => x.id !== 'risk' && x.id !== 'risk-max');
  add('levels', levelIssues.length === 0, 'All three levels are set and on the correct side.', levelIssues.map((x) => x.text).join(' '));

  const minRR = limit('rr');
  if (minRR !== null) {
    add('rr', m.rr !== null && m.rr >= minRR, 'Reward-to-risk is ' + (m.rr === null ? '' : m.rr.toFixed(2)) + ', at or above ' + minRR + '.',
      m.rr === null ? 'Reward-to-risk could not be calculated from the levels.' : 'Reward-to-risk is ' + m.rr.toFixed(2) + ', below the minimum of ' + minRR + '.');
  }

  const maxRisk = limit('risk');
  const risk = num(s.riskPct);
  if (maxRisk !== null) {
    add('risk', risk !== null && risk > 0 && risk <= maxRisk, 'Risk is ' + (risk ?? '') + '%, within the ' + maxRisk + '% maximum.',
      risk === null || risk <= 0 ? 'No valid risk percentage is recorded.' : 'Risk is ' + risk + '%, above the ' + maxRisk + '% maximum.');
  }

  const minStop = num(rules.stop?.value ?? '');
  if (minStop !== null) {
    add('stop', m.riskPips !== null && m.riskPips >= minStop, 'Stop is ' + (m.riskPips ?? '') + ' pips from entry.',
      m.riskPips === null ? 'Stop distance could not be calculated.' : 'Stop is only ' + m.riskPips + ' pips from entry; the minimum is ' + minStop + '.');
  }

  const buy = s.direction === 'buy';
  if (bias === 'bullish' || bias === 'bearish') {
    const agree = (bias === 'bullish') === buy;
    add('bias', agree, 'The ' + s.direction + ' agrees with the ' + bias + ' bias.', 'The ' + s.direction + ' goes against the ' + bias + ' bias for the day.');
  } else {
    add('bias', false, '', 'No bullish or bearish bias is recorded for the day.');
  }

  const minChars = num(rules.rationale?.value ?? '') ?? 1;
  const len = s.rationale.trim().length;
  add('rationale', len >= minChars, 'Reasoning is recorded (' + len + ' characters).', len === 0 ? 'No reasoning is recorded.' : 'Reasoning has ' + len + ' characters; at least ' + minChars + ' are required.');

  const minChecks = num(rules.checks?.value ?? '') ?? 0;
  add('checks', s.checks.length >= minChecks, s.checks.length + ' of 7 setup checks ticked.', 'Only ' + s.checks.length + ' of 7 setup checks are ticked; ' + minChecks + ' are required.');

  const minAn = num(rules.analysis?.value ?? '') ?? 0;
  const anOn = analysis ? Object.values(analysis.items).filter((x) => x.on).length : 0;
  add('analysis', anOn >= minAn, anOn + ' of 12 analysis items marked.', 'Only ' + anOn + ' of 12 analysis items are marked; ' + minAn + ' are required.');

  const framesOk = !!analysis && analysis.htf.trim() !== '' && analysis.ltf.trim() !== '';
  add('frames', framesOk, 'Both timeframe notes are filled in.', 'The higher-timeframe and lower-timeframe notes are not both filled in.');

  add('news', !!analysis && analysis.news.trim() !== '', 'The news note is filled in.', 'The news note for the day is empty.');
  add('shot', s.attachments.length >= 1, s.attachments.length + ' screenshot(s) attached.', 'No screenshot is attached to this setup.');

  const done = MANUAL_ITEMS.filter((x) => manual[x.id]).length;
  add('visual', done === MANUAL_ITEMS.length, 'All visual checks are ticked.', done + ' of ' + MANUAL_ITEMS.length + ' visual checks ticked.');

  const maxDay = num(rules.daily?.value ?? '');
  const confirmedToday = daySetups.filter((x) => x.status === 'confirmed').length;
  if (maxDay !== null) add('daily', confirmedToday <= maxDay, confirmedToday + ' confirmed setup(s) today.', confirmedToday + ' confirmed setups today; the limit is ' + maxDay + '.');

  const maxPair = num(rules.pair?.value ?? '');
  const samePair = daySetups.filter((x) => x.status === 'confirmed' && x.pair === s.pair).length;
  if (maxPair !== null) add('pair', samePair <= maxPair, samePair + ' confirmed setup(s) on ' + s.pair + ' today.', samePair + ' confirmed setups on ' + s.pair + ' today; the limit is ' + maxPair + '.');

  if (prop) {
    const loss = m.actualRisk ?? m.riskAmount;
    if (loss === null) {
      add('prop', false, '', 'The loss if stopped out could not be calculated, so it cannot be checked against ' + prop.label + '. Check the pair conversion and balance.', true);
    } else {
      const room = Math.min(prop.dailyRemaining, prop.totalRemaining);
      const share = room > 0 ? Math.round((loss / room) * 100) : 999;
      const ok = loss < room;
      const text = 'A stop-out costs about ' + fmt(loss) + ' ' + prop.currency + ', ' + share + '% of the ' + fmt(room) + ' left on ' + prop.label + '.';
      add('prop', ok, text, text + ' It does not fit inside the remaining limit.');
    }
  }

  const pts = checks.reduce((a, c) => a + (c.level === 'pass' ? 1 : c.level === 'warn' ? 0.5 : 0), 0);
  const score = checks.length === 0 ? 0 : Math.round((pts / checks.length) * 100);
  const anyFail = checks.some((c) => c.level === 'fail');
  const anyWarn = checks.some((c) => c.level === 'warn');
  const verdict: Verdict = checks.length === 0 ? 'review' : anyFail ? 'fail' : anyWarn ? 'review' : 'pass';
  return { checks, score, verdict, rr: m.rr, riskPips: m.riskPips, riskAmount: m.actualRisk ?? m.riskAmount, lots: m.lots };
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  pass: 'Meets your rules',
  review: 'Needs review',
  fail: 'Breaks your rules',
};
// yk-eof
