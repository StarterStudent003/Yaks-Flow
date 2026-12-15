import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOff, CheckCheck, Trash2 } from 'lucide-react';
import { ago, clearEvents, markAllRead, markRead, useAlerts } from './alerts';
import { Seg } from './kit';

export default function NotificationsPage() {
  const { list, unread, ids, hasEvents } = useAlerts();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const navigate = useNavigate();
  const shown = filter === 'unread' ? list.filter((a) => !a.read) : list;

  return (
    <div className="yk-page">
      <div className="yk-hero">
        <h1>Notifications</h1>
        <span className="yk-chip">{unread === 0 ? 'All read' : unread + ' unread'}</span>
      </div>
      <section className="yk-panel yk-t-silver">
        <div className="yk-bar">
          <Seg label="Filter" value={filter} onChange={setFilter}
            options={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread' }]} />
          <span className="yk-grow" />
          <button type="button" className="yk-ghost" disabled={unread === 0} onClick={() => markAllRead(ids)}>
            <CheckCheck size={16} aria-hidden="true" /> Mark all read
          </button>
          <button type="button" className="yk-ghost" disabled={!hasEvents} onClick={clearEvents}>
            <Trash2 size={16} aria-hidden="true" /> Clear history
          </button>
        </div>
        {shown.length === 0 ? (
          <div className="yk-empty"><span><BellOff size={22} aria-hidden="true" /><br />{filter === 'unread' ? 'Nothing unread.' : 'No notifications.'}</span></div>
        ) : (
          <ul className="yk-nlist">
            {shown.map((a) => (
              <li key={a.id}>
                <button type="button" className={'yk-note yk-t-' + a.tone + (a.read ? ' is-read' : '')}
                  onClick={() => { markRead(a.id); if (a.to) navigate(a.to); }}>
                  <i className="yk-dot" aria-hidden="true" />
                  <span className="yk-note-txt"><strong>{a.title}</strong><small>{a.body}</small></span>
                  <time>{a.kind === 'live' ? 'Now' : ago(a.at)}</time>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="yk-fhint">Alerts about the current day clear themselves when you resolve them. Saved events can be cleared above.</p>
      </section>
    </div>
  );
}
// yk-eof
