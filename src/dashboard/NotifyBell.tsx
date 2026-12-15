import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { ago, markAllRead, markRead, useAlerts } from './alerts';

export default function NotifyBell() {
  const { list, unread, ids } = useAlerts();
  const [open, setOpen] = useState<boolean>(false);
  const box = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); window.removeEventListener('keydown', key); };
  }, [open]);

  const shown = list.slice(0, 6);
  return (
    <div className="yk-bellwrap" ref={box}>
      <button type="button" className={'yk-iconbtn yk-bell' + (unread > 0 ? ' has-new' : '')} aria-haspopup="true" aria-expanded={open}
        aria-label={unread > 0 ? 'Notifications, ' + unread + ' unread' : 'Notifications'} onClick={() => setOpen((o) => !o)}>
        <Bell size={19} aria-hidden="true" />
        {unread > 0 && <span className="yk-badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="yk-pop" role="region" aria-label="Notifications">
          <div className="yk-pop-head">
            <strong>Notifications</strong>
            <button type="button" className="yk-textbtn" disabled={unread === 0} onClick={() => markAllRead(ids)}>
              <CheckCheck size={15} aria-hidden="true" /> Mark all read
            </button>
          </div>
          {shown.length === 0 ? (
            <p className="yk-pop-empty">You are all caught up.</p>
          ) : (
            <ul className="yk-pop-list">
              {shown.map((a) => (
                <li key={a.id}>
                  <button type="button" className={'yk-note yk-t-' + a.tone + (a.read ? ' is-read' : '')}
                    onClick={() => { markRead(a.id); if (a.to) navigate(a.to); setOpen(false); }}>
                    <i className="yk-dot" aria-hidden="true" />
                    <span className="yk-note-txt">
                      <strong>{a.title}</strong>
                      <small>{a.body}</small>
                    </span>
                    <time>{a.kind === 'live' ? 'Now' : ago(a.at)}</time>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link to="/dashboard/notifications" className="yk-pop-foot">See all</Link>
        </div>
      )}
    </div>
  );
}
// yk-eof
