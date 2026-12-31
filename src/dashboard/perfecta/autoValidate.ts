import { getState } from '../setup/store';
import { evaluate } from './engine';
import { getPerfecta, saveReport } from './store';

export const AUTO_NOTE = 'Auto-checked. Tick the three items yourself to finish.';

/** Checks every confirmed setup that has no report yet against the saved rules. Nothing to press. Returns how many were done. */
export function autoValidateNew(): number {
  const st = getState();
  const pf = getPerfecta();
  let n = 0;
  for (const rec of st.confirmed) {
    if (pf.reports.some((r) => r.recordId === rec.id)) continue;
    const ev = evaluate({
      record: rec, analysis: st.days[rec.date]?.analysis, settings: st.settings, rules: pf.rules,
      daySetups: st.days[rec.date]?.setups ?? [], prop: null, manual: {},
    });
    saveReport({
      recordId: rec.id, setupId: rec.setupId, date: rec.date, pair: rec.setup.pair, direction: rec.setup.direction, timeframe: rec.setup.timeframe,
      score: ev.score, verdict: ev.verdict, checks: ev.checks, rr: ev.rr, riskPips: ev.riskPips, riskAmount: ev.riskAmount, lots: ev.lots,
      propLabel: '', manual: {}, propId: '', note: AUTO_NOTE,
    }, true);
    n += 1;
  }
  return n;
}
// yk-eof
