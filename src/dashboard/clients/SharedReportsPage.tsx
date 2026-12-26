import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import './clients.css';

interface R { id: string; title: string; body: string; created_at: string }

export default function SharedReportsPage() {
  const [rows, setRows] = useState<R[] | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState('');
  useEffect(() => {
    let live = true;
    void supabase.from('shared_reports').select('id,title,body,created_at').order('created_at', { ascending: false }).limit(100).then(({ data, error }) => {
      if (!live) return;
      if (error) setErr(error.message); else setRows((data ?? []) as R[]);
    });
    return () => { live = false; };
  }, []);
  return (
    <div className="yk-page">
      <div className="yk-hero"><h1>Shared reports</h1></div>
      <div className="cl-stack">
        {err !== '' && <div className="cl-note is-err" role="alert">{err}</div>}
        {rows !== null && rows.length === 0 && err === '' && <div className="cl-panel"><div className="cl-empty">No reports have been shared with you yet.</div></div>}
        {(rows ?? []).map((r) => (
          <section key={r.id} className="cl-panel">
            <h2>{r.title}</h2>
            <p>{new Date(r.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
            {open === r.id
              ? <><p style={{ whiteSpace: 'pre-wrap', color: '#082255' }}>{r.body || 'This report has no text.'}</p><div className="cl-bar"><button type="button" className="cl-btn cl-ghost cl-small" onClick={() => setOpen('')}>Close</button></div></>
              : <div className="cl-bar"><button type="button" className="cl-btn cl-small" onClick={() => setOpen(r.id)}>Read</button></div>}
          </section>
        ))}
      </div>
    </div>
  );
}
// yk-eof
