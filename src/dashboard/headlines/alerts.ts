import { getPairs } from '../setup/pairs';
import { getSmart } from '../smart/core/store';
import { quietNow } from '../smart/notifications/plan';
import { showNow } from '../smart/notifications/native';
import { addNews } from '../hub/feed';
import { catLabel, IMP_LABEL } from './classify';
import { matches } from './rules';
import { alertRule, data } from './store';
import type { HItem } from './store';

const MAX_RING = 3;

/** New headlines that pass the person's alert rules go to the Notification Center; a system notification only outside quiet hours. */
export async function alertFor(added: HItem[], now: number): Promise<void> {
  const rule = alertRule.get();
  if (!rule.on || added.length === 0) return;
  const done = new Set(data.get().alerted);
  const pairs = getPairs();
  const hits = added.filter((i) => !done.has(i.id) && now - i.published < 6 * 3600000 && matches(i, rule, pairs)).sort((a, b) => b.published - a.published).slice(0, 20);
  if (hits.length === 0) return;
  const quiet = rule.quiet && quietNow(getSmart());
  let rang = 0;
  for (const i of hits) {
    const ring = !quiet && rang < MAX_RING;
    addNews({ id: 'news:' + i.id, title: i.title, body: [i.currency, catLabel(i.cat), IMP_LABEL[i.imp] + ' priority'].join(' · '), at: new Date(now).toISOString(), imp: i.imp, to: '/dashboard/news/headline/' + encodeURIComponent(i.id) });
    if (ring) { rang++; await showNow(i.title, i.currency + ' · ' + catLabel(i.cat), '/dashboard/news/headline/' + encodeURIComponent(i.id)).catch(() => undefined); }
  }
  data.set((d) => ({ ...d, alerted: [...d.alerted, ...hits.map((h) => h.id)].slice(-500) }));
}
// yk-eof
