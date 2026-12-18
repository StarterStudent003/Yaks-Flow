import { useMemo } from 'react';
import { Repeat } from 'lucide-react';
import { TYPE_LABEL } from './calc';
import { fmt } from './money';
import { addTx, useFinance } from './store';
import { todayKey } from '../setup/dates';
import '../apps/apps.css';

/** Your recent entries as one-tap buttons: no typing to record the same thing again. */
export default function RepeatChips({ accountId }: { accountId: string }) {
  const { accounts, txs } = useFinance();
  const picks = useMemo(() => {
    const seen = new Set<string>();
    const out = [];
    const sorted = [...txs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    for (const t of sorted) {
      if (accountId && t.accountId !== accountId) continue;
      if (!accounts.some((a) => a.id === t.accountId)) continue;
      const key = [t.type, t.accountId, t.toAccountId, t.amount, t.category, t.note].join('|');
      if (seen.has(key)) continue;
      seen.add(key); out.push(t);
      if (out.length >= 5) break;
    }
    return out;
  }, [txs, accounts, accountId]);
  if (picks.length === 0) return null;
  return (
    <div className="fin-repeat" role="group" aria-label="Add again with one tap">
      <small>Add again today</small>
      <div className="fin-repeat-row">
        {picks.map((t) => {
          const a = accounts.find((x) => x.id === t.accountId);
          return (
            <button key={t.id} type="button" className="fin-chip"
              onClick={() => addTx({ date: todayKey(), accountId: t.accountId, type: t.type, amount: t.amount, toAccountId: t.toAccountId, category: t.category, note: t.note })}>
              <Repeat size={14} aria-hidden="true" /> {TYPE_LABEL[t.type]}{t.category ? ' · ' + t.category : ''} · {fmt(t.amount, a?.currency ?? '')}
            </button>
          );
        })}
      </div>
    </div>
  );
}
// yk-eof
