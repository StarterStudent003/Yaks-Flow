/**
 * Plain-English reading of a news item, with the USD pairs it usually touches.
 * Everything here is a written rule, not a prediction. It says how the market usually
 * reacts when the news is good or bad for a currency. It never says what price WILL do.
 */
export type Stance = 'strong' | 'weak' | 'unclear';
export type Side = 'BUY' | 'SELL';
export interface PairCall { pair: string; side: Side }
export interface Term { name: string; what: string; why: string; lowerIsBetter: boolean }


/** What to do on each USD pair when ONE currency is strong. If it is weak, every side flips. */
const WHEN_STRONG: Record<string, PairCall[]> = {
  USD: [
    { pair: 'XAUUSD', side: 'SELL' }, { pair: 'EURUSD', side: 'SELL' }, { pair: 'GBPUSD', side: 'SELL' }, { pair: 'AUDUSD', side: 'SELL' },
    { pair: 'NZDUSD', side: 'SELL' }, { pair: 'USDJPY', side: 'BUY' }, { pair: 'USDCAD', side: 'BUY' }, { pair: 'USDCHF', side: 'BUY' },
  ],
  EUR: [{ pair: 'EURUSD', side: 'BUY' }],
  GBP: [{ pair: 'GBPUSD', side: 'BUY' }],
  AUD: [{ pair: 'AUDUSD', side: 'BUY' }],
  NZD: [{ pair: 'NZDUSD', side: 'BUY' }],
  JPY: [{ pair: 'USDJPY', side: 'SELL' }],
  CAD: [{ pair: 'USDCAD', side: 'SELL' }],
  CHF: [{ pair: 'USDCHF', side: 'SELL' }],
};
const flip = (s: Side): Side => (s === 'BUY' ? 'SELL' : 'BUY');

export function callsFor(cur: string, stance: Stance): PairCall[] {
  const base = WHEN_STRONG[cur.toUpperCase()];
  if (!base || stance === 'unclear') return [];
  return stance === 'strong' ? base : base.map((c) => ({ pair: c.pair, side: flip(c.side) }));
}
export const hasUsdPair = (cur: string): boolean => WHEN_STRONG[cur.toUpperCase()] !== undefined;

const TERMS: { re: RegExp; t: Term }[] = [
  { re: /core (cpi|pce)|core consumer price/i, t: { name: 'Core inflation', what: 'How fast everyday prices are rising, without food and fuel.', why: 'Central banks watch it most. Hotter than expected makes rate cuts less likely, so the currency usually rises.', lowerIsBetter: false } },
  { re: /\b(cpi|consumer prices?|inflation)\b/i, t: { name: 'Inflation (CPI)', what: 'How fast the prices people pay are rising.', why: 'Higher inflation than expected points to higher interest rates, which usually lifts the currency.', lowerIsBetter: false } },
  { re: /\b(ppi|producer price)\b/i, t: { name: 'Producer prices', what: 'Prices businesses pay at the factory gate. It often leads consumer inflation.', why: 'Hotter than expected hints at more inflation ahead, which usually lifts the currency.', lowerIsBetter: false } },
  { re: /\bpce\b/i, t: { name: 'PCE inflation', what: 'The inflation gauge the US Federal Reserve prefers.', why: 'Hotter than expected points to higher rates for longer, which usually lifts the dollar.', lowerIsBetter: false } },
  { re: /non-?farm|\bnfp\b|payrolls/i, t: { name: 'Non-Farm Payrolls', what: 'How many jobs the US economy added last month.', why: 'More jobs than expected means a strong economy and fewer rate cuts, which usually lifts the dollar. It often moves gold and every dollar pair sharply.', lowerIsBetter: false } },
  { re: /unemployment (rate|change)/i, t: { name: 'Unemployment', what: 'The share of people without a job who want one.', why: 'Here LOWER is better. A lower rate than expected means a strong job market and usually lifts the currency.', lowerIsBetter: true } },
  { re: /jobless claims|unemployment claims|initial claims/i, t: { name: 'Jobless claims', what: 'New people applying for unemployment help this week.', why: 'Here LOWER is better. Fewer claims than expected means a strong job market.', lowerIsBetter: true } },
  { re: /\badp\b|employment change|jolts|job openings|average hourly earnings|wage/i, t: { name: 'Jobs and wages', what: 'A reading on hiring and pay.', why: 'Stronger than expected means a healthy economy and pay pressure on prices, which usually lifts the currency.', lowerIsBetter: false } },
  { re: /\bgdp\b/i, t: { name: 'GDP', what: 'The size of the whole economy, and how fast it grew.', why: 'Growth better than expected usually lifts the currency.', lowerIsBetter: false } },
  { re: /retail sales/i, t: { name: 'Retail sales', what: 'How much shoppers spent.', why: 'Spending is most of the economy. Stronger than expected usually lifts the currency.', lowerIsBetter: false } },
  { re: /\b(ism|pmi|business activity|factory|manufacturing|services)\b/i, t: { name: 'Business activity (PMI/ISM)', what: 'A survey of how busy companies are. Above 50 means growth.', why: 'Stronger than expected usually lifts the currency.', lowerIsBetter: false } },
  { re: /consumer (confidence|sentiment)|\bzew\b|\bifo\b|tankan/i, t: { name: 'Confidence survey', what: 'How confident people or firms feel.', why: 'Better than expected is mildly positive for the currency.', lowerIsBetter: false } },
  { re: /durable goods|factory orders|industrial production/i, t: { name: 'Factory data', what: 'Orders and output of factories.', why: 'Stronger than expected usually lifts the currency.', lowerIsBetter: false } },
  { re: /trade balance|current account/i, t: { name: 'Trade balance', what: 'What a country sells abroad minus what it buys.', why: 'A better balance than expected is mildly positive for the currency.', lowerIsBetter: false } },
  { re: /housing|building permits|home sales|house price/i, t: { name: 'Housing', what: 'Home building and sales.', why: 'A slower signal. Stronger than expected is mildly positive for the currency.', lowerIsBetter: false } },
  { re: /(rate decision|interest rate|cash rate|official bank rate|federal funds|fomc (statement|meeting)|monetary policy (decision|statement))/i, t: { name: 'Interest-rate decision', what: 'The central bank sets the main interest rate.', why: 'A higher rate than expected, or a tougher tone, lifts the currency. A cut or softer tone weakens it. The speech after matters as much as the number.', lowerIsBetter: false } },
  { re: /minutes/i, t: { name: 'Meeting minutes', what: 'The written record of what the central bank argued about last meeting.', why: 'It shows how close they are to changing rates. Tougher words lift the currency, softer words weaken it.', lowerIsBetter: false } },
  { re: /(speaks|speech|testifies|testimony|press conference|governor|chair|president)/i, t: { name: 'Central bank speech', what: 'A top official talks about the economy and rates.', why: 'Prices jump on a single sentence. Tougher on inflation lifts the currency, softer weakens it. Wait for the tone before acting.', lowerIsBetter: false } },
];

export function termOf(title: string): Term | null {
  for (const x of TERMS) if (x.re.test(title)) return x.t;
  return null;
}

const UP = /\b(rise[sn]?|rising|increase[sd]?|higher|accelerat\w*|jump\w*|surg\w*|grew|grow\w*|expand\w*|stronger|strengthen\w*|climb\w*|added)\b/i;
const DOWN = /\b(fall[s]?|fell|falling|decrease[sd]?|lower\w*|slow\w*|declin\w*|drop\w*|eas(e|es|ed|ing)|contract\w*|weaker|weaken\w*|shrink\w*|lost|loses)\b/i;
const HAWK = /\b(rais\w*|hike[sd]?|tighten\w*|restrictive|hawkish|higher for longer)\b/i;
const DOVE = /\b(cut[s]?|reduc\w*|lower\w*|eas(e|es|ed|ing)|accommodat\w*|dovish|stimulus)\b/i;
const HOLD = /\b(maintain\w*|unchanged|holds?|held|keeps?|steady|on hold)\b/i;

export interface HeadRead {
  term: Term | null;
  stance: Stance;
  clear: boolean;
  summary: string;
  calls: PairCall[];
}

/** Reads a central-bank headline. A title alone is usually not enough, and the text says so. */
export function readHeadline(title: string, cur: string): HeadRead {
  const term = termOf(title);
  let stance: Stance = 'unclear';
  let why = '';
  const isRate = /(rate|monetary policy|fomc|policy)/i.test(title);
  if (term && /unemployment|claims/i.test(term.name)) {
    if (UP.test(title)) { stance = 'weak'; why = 'Unemployment rising points to a weaker job market.'; } else if (DOWN.test(title)) { stance = 'strong'; why = 'Unemployment falling points to a stronger job market.'; }
  } else if (isRate && HAWK.test(title) && !HOLD.test(title)) { stance = 'strong'; why = 'The title talks about raising or tightening, which is positive for the currency.'; }
  else if (isRate && DOVE.test(title) && !HOLD.test(title)) { stance = 'weak'; why = 'The title talks about cutting or easing, which is negative for the currency.'; }
  else if (term && !isRate && UP.test(title) && !DOWN.test(title)) { stance = 'strong'; why = 'The title says the figure rose, which usually helps the currency.'; }
  else if (term && !isRate && DOWN.test(title) && !UP.test(title)) { stance = 'weak'; why = 'The title says the figure fell, which usually hurts the currency.'; }
  else if (isRate && HOLD.test(title)) { why = 'The title says rates were held. A hold is already expected most of the time, so the tone of the statement matters more than the decision.'; }
  const clear = stance !== 'unclear';
  const calls = callsFor(cur, stance);
  const summary = clear
    ? (cur + ' leans ' + (stance === 'strong' ? 'stronger' : 'weaker') + '. ' + why)
    : (why !== '' ? why : 'The title alone does not say if this is good or bad for ' + cur + '. Open the full text and compare it with what was expected.');
  return { term, stance, clear, summary, calls };
}

export interface Scenario { label: string; stance: Stance; calls: PairCall[]; text: string }

/** Before a release: what each result usually means. Uses the published forecast. */
export function scenariosFor(title: string, cur: string, forecast: string): { term: Term | null; list: Scenario[] } {
  const term = termOf(title);
  if (!term) return { term: null, list: [] };
  const better: Stance = 'strong';
  const worse: Stance = 'weak';
  const f = forecast !== '' ? ' (forecast ' + forecast + ')' : '';
  const goodWord = term.lowerIsBetter ? 'Lower than forecast' : 'Higher than forecast';
  const badWord = term.lowerIsBetter ? 'Higher than forecast' : 'Lower than forecast';
  return {
    term,
    list: [
      { label: goodWord + f, stance: better, calls: callsFor(cur, better), text: cur + ' usually strengthens.' },
      { label: badWord + f, stance: worse, calls: callsFor(cur, worse), text: cur + ' usually weakens.' },
      { label: 'Same as forecast', stance: 'unclear', calls: [], text: 'Often a small move. Many traders stay out.' },
    ],
  };
}

export const HOW_TO: string[] = [
  'Do not trade the first spike. Spreads widen and prices whip in the first minute.',
  'Wait for the first 5 or 15 minute candle to close, then check it agrees with the direction above.',
  'Set a stop loss before you enter, and risk only a small part of the account.',
  'If the number matches the forecast, or the signals disagree, staying out is a valid choice.',
];
export const DISCLAIMER = 'This is a guide built from simple rules, not advice and not a forecast. Markets can do the opposite. You decide and you carry the risk.';
// yk-eof
