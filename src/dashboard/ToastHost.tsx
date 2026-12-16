import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { onToast } from './notify';
import type { Toast } from './notify';
import './notify.css';

const SHOW_MS = 3800;

export default function ToastHost() {
  const [items, setItems] = useState<Toast[]>([]);
  const timers = useRef<number[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const off = onToast((t) => {
      setItems((cur) => [...cur.slice(-2), t]);
      timers.current.push(window.setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== t.id)), SHOW_MS));
    });
    const pending = timers.current;
    return () => { off(); pending.forEach((x) => window.clearTimeout(x)); };
  }, []);

  if (items.length === 0) return <div className="yk-toasts" aria-live="polite" />;
  return (
    <div className="yk-toasts" aria-live="polite" role="status">
      {items.map((t) => (
        <button key={t.id} type="button" className={'yk-toast yk-t-' + t.tone}
          onClick={() => { if (t.to) navigate(t.to); setItems((cur) => cur.filter((x) => x.id !== t.id)); }}>
          <i className="yk-dot" aria-hidden="true" />
          <span><strong>{t.title}</strong>{t.body && <small>{t.body}</small>}</span>
        </button>
      ))}
    </div>
  );
}
// yk-eof
