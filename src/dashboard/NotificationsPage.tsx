import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOff, CheckCheck, X } from 'lucide-react';
import { ago } from './alerts';
import { Seg } from './kit';
import { catLabel } from './hub/model';
import type { Pri } from './hub/model';
import { clearHistory, dismissItem, readItem, readMany, useCenter } from './hub/feed';
import type { ItemView } from './hub/feed';
import RemindersPanel from './hub/RemindersPanel';
import { HealthPanel, PrefsPanel } from './hub/PrefsHealth';
import './hub/hub.css';

type Section = 'inbox' | 'reminders' | 'prefs' | 'health';
type Tab = 'all' | 'unread' | 'important' | 'trading' | 'news' | 'financial' | 'reminders' | 'history';
const TABS: [Tab, string][] = [['all', 'All'], ['unread', 'Unread'], ['important', 'Important'], ['trading', 'Trading alerts'], ['news', 'Market news'], ['financial', 'Financial'], ['reminders', 'Scheduled reminders'], ['history', 'History']];
const PRI_TXT: Record<Pri, string> = { low: 'Low', normal: 'Normal', high: 'High', critical: 'Critical' };

const inTab = (i: ItemView, t: Tab): boolean => {
  if (t === 'history') return true;
  if (i.dismissed) return false;
  switch (t) {
    case 'all': return true;
    case 'unread': return !i.read;
    case 'important': return i.pri === 'high' || i.pri === 'critical';
    case 'trading': return i.cat === 'trading';
    case 'news': return i.cat === 'market' || i.cat === 'calendar';
    case 'financial': return i.cat === 'financial';
    default: return i.cat === 'reminder';
  }
};

function Activity({ items }: { items: ItemView[] }) {
  const days = useMemo(() => {
    const out: { label: string; n: number }[] = [];
    for (let k = 6; k >= 0; k--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - k);
      const end = d.getTime() + 86400000;
      out.push({ label: d.toLocaleDateString([], { weekday: 'short' }), n: items.filter((i) => !i.live && Date.parse(i.at) >= d.getTime() && Date.parse(i.at) < end).length });
    }
    return out;
  }, [items]);
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <div className="hb-act" role="img" aria-label={'Notifications in the last 7 days: ' + days.map((d) => d.label + ' ' + d.n).join(', ')}>
      {days.map((d) => <div key={d.label}><i style={{ height: Math.max(3, Math.round((d.n / max) * 44)) + 'px' }} /><b>{d.n}</b><small>{d.label}</small></div>)}
    </div>
  );
}

export default function NotificationsPage() {
  const { items, unread } = useCenter();
  const [sec, setSec] = useState<Section>('inbox');
  const [tab, setTab] = useState<Tab>('all');
  const navigate = useNavigate();
  const shown = items.filter((i) => inTab(i, tab));
  const open = items.filter((i) => !i.dismissed);

  return (
    <div className="yk-page">
      <div className="yk-hero">
        <h1>Notifications</h1>
        <span className="yk-chip">{unread === 0 ? 'All read' : unread + ' unread'}</span>
      </div>
      <Seg label="Section" value={sec} onChange={setSec}
        options={[{ value: 'inbox', label: 'Inbox' }, { value: 'reminders', label: 'Reminders' }, { value: 'prefs', label: 'Preferences' }, { value: 'health', label: 'Health' }]} />

      {sec === 'reminders' && <RemindersPanel />}
      {sec === 'prefs' && <PrefsPanel />}
      {sec === 'health' && <HealthPanel />}
      {sec === 'inbox' && (
        <section className="yk-panel yk-t-silver">
          <div className="hb-tabs" role="tablist" aria-label="Filter notifications">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={'hb-tab' + (tab === id ? ' is-on' : '')} onClick={() => setTab(id)}>
                {label}{id === 'unread' && unread > 0 ? <b>{unread}</b> : null}
              </button>
            ))}
          </div>
          <div className="yk-bar">
            <Activity items={items} />
            <span className="yk-grow" />
            <button type="button" className="yk-ghost" disabled={unread === 0} onClick={() => readMany(open.map((i) => i.id))}><CheckCheck size={16} aria-hidden="true" /> Mark all read</button>
            <button type="button" className="yk-ghost" disabled={items.every((i) => i.live)} onClick={clearHistory}>Clear history</button>
          </div>
          {shown.length === 0 ? (
            <div className="yk-empty"><span><BellOff size={22} aria-hidden="true" /><br />{tab === 'unread' ? 'Nothing unread.' : tab === 'history' ? 'No history yet.' : 'Nothing here.'}</span></div>
          ) : (
            <ul className="yk-nlist">
              {shown.map((a) => (
                <li key={a.id} className={'hb-n is-' + a.pri + (a.read ? ' is-read' : '') + (a.dismissed ? ' is-gone' : '')}>
                  <button type="button" className={'yk-note yk-t-' + a.tone + (a.read ? ' is-read' : '')} onClick={() => { readItem(a.id); if (a.to) navigate(a.to); }}>
                    <i className="yk-dot" aria-hidden="true" />
                    <span className="yk-note-txt">
                      <span className="hb-meta"><em>{catLabel(a.cat)}</em><em className={'hb-p is-' + a.pri}>{PRI_TXT[a.pri]}</em>{a.delivered && <em className="hb-p is-ok">Arrived on this phone</em>}{a.dismissed && <em>Dismissed</em>}</span>
                      <strong>{a.title}</strong><small>{a.body}</small>
                    </span>
                    <time>{a.live ? 'Now' : ago(a.at)}</time>
                  </button>
                  {!a.dismissed && <button type="button" className="hb-x" aria-label={'Dismiss ' + a.title} onClick={() => dismissItem(a.id)}><X size={16} aria-hidden="true" /></button>}
                </li>
              ))}
            </ul>
          )}
          <p className="yk-fhint">Dismissed items leave the lists but stay in History. “Arrived on this phone” appears only when the phone really received it while the app was open. Alerts about the current day clear themselves when you resolve them.</p>
        </section>
      )}
    </div>
  );
}
// yk-eof
