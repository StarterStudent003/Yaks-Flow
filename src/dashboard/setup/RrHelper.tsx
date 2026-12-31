import { Copy, Repeat, Target } from 'lucide-react';
import type { Setup, Settings } from './types';
import { decimals, num } from './calc';
import { useSetupStore } from './store';
import './quick.css';

/** One-tap helpers under the price boxes. They only use numbers you already typed. */
export default function RrHelper({ s, settings, locked, set }: { s: Setup; settings: Settings; locked: boolean; set: (p: Partial<Setup>) => void }) {
  const store = useSetupStore();
  if (locked) return null;
  const e = num(s.entry), sl = num(s.stopLoss);
  const dec = Math.max(decimals(s.entry), decimals(s.stopLoss));
  const chips: { key: string; label: string; icon: 'tp' | 'flip' | 'copy'; run: () => void }[] = [];
  if (e !== null && sl !== null && sl !== e) {
    const side = sl < e ? 'buy' : 'sell';
    if (side !== s.direction) chips.push({ key: 'flip', label: 'Stop is on the ' + (side === 'buy' ? 'buy' : 'sell') + ' side: switch to ' + side, icon: 'flip', run: () => set({ direction: side }) });
    const mins = num(settings.minRR) ?? 2;
    for (const r of Array.from(new Set([mins, 2, 3]))) {
      const d = Math.abs(e - sl) * r;
      const tp = (s.direction === 'buy' ? e + d : e - d).toFixed(dec);
      chips.push({ key: 'tp' + r, label: 'Take-profit 1:' + r + ' (' + tp + ')', icon: 'tp', run: () => set({ takeProfit: tp }) });
    }
  }
  let prev: Setup | null = null;
  for (const day of Object.values(store.days)) for (const x of day.setups) if (x.id !== s.id && (x.checks.length > 0 || x.conditions.length > 0) && (!prev || x.updatedAt > prev.updatedAt)) prev = x;
  if (prev && s.checks.length === 0) { const p = prev; chips.push({ key: 'copy', label: 'Use my last setup\'s checks', icon: 'copy', run: () => set({ checks: [...p.checks], conditions: [...p.conditions], setupType: s.setupType || p.setupType }) }); }
  if (chips.length === 0) return null;
  return (
    <div className="rr-row" aria-label="Quick helpers">
      {chips.map((c) => (
        <button key={c.key} type="button" className="ds-btn" onClick={c.run}>
          {c.icon === 'tp' ? <Target size={16} aria-hidden="true" /> : c.icon === 'flip' ? <Repeat size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {c.label}
        </button>
      ))}
    </div>
  );
}
// yk-eof
