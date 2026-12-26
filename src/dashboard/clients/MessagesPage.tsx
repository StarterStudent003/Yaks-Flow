import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import './clients.css';

interface Conv { id: string; other_id: string; other_name: string; other_kind: string; last_body: string | null; last_at: string; unread: number }
interface Dir { id: string; name: string; kind: string }
interface Msg { id: number; mine: boolean; body: string; created_at: string; read_at: string | null }

const hm = (iso: string): string => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function MessagesPage() {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [dir, setDir] = useState<Dir[]>([]);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [cur, setCur] = useState<{ id: string; with: string; kind: string } | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const last = useRef(0);
  const box = useRef<HTMLDivElement | null>(null);

  const loadConvs = useCallback(async () => {
    const { data, error } = await supabase.rpc('msg_conversations_list');
    if (error) setErr(error.message); else setConvs((data ?? []) as Conv[]);
  }, []);
  useEffect(() => { void loadConvs(); const t = window.setInterval(() => { if (!document.hidden) void loadConvs(); }, 15000); return () => window.clearInterval(t); }, [loadConvs]);

  useEffect(() => {
    if (!adding) return;
    const t = window.setTimeout(() => {
      void supabase.rpc('msg_directory', { p_search: q }).then(({ data, error }) => { if (error) setErr(error.message); else setDir((data ?? []) as Dir[]); });
    }, 250);
    return () => window.clearTimeout(t);
  }, [adding, q]);

  const pull = useCallback(async (id: string, after: number) => {
    const { data, error } = await supabase.rpc('msg_thread', { p_conv: id, p_after: after });
    if (error) { setErr(error.message); return; }
    const add = (data ?? []) as Msg[];
    if (add.length === 0) return;
    last.current = add[add.length - 1]?.id ?? after;
    setMsgs((m) => (after === 0 ? add : [...m, ...add.filter((x) => !m.some((y) => y.id === x.id))]));
    void loadConvs();
  }, [loadConvs]);

  useEffect(() => {
    last.current = 0; setMsgs([]);
    if (!cur || cur.id === '') return;
    void pull(cur.id, 0);
    const t = window.setInterval(() => { if (!document.hidden) void pull(cur.id, last.current); }, 5000);
    return () => window.clearInterval(t);
  }, [cur, pull]);
  useEffect(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }, [msgs]);

  const send = async () => {
    const body = text.trim();
    if (!cur || body === '' || busy) return;
    setBusy(true); setErr('');
    const peer = cur.with;
    const { error } = await supabase.rpc('msg_send', { p_to: peer, p_body: body });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setText('');
    const { data } = await supabase.rpc('msg_conversations_list');
    const list = (data ?? []) as Conv[];
    setConvs(list);
    const c = list.find((x) => x.other_id === peer);
    if (c && cur.id === '') setCur({ id: c.id, with: c.other_id, kind: c.other_kind });
    else if (c) void pull(c.id, last.current);
  };

  const start = (d: Dir) => {
    const ex = convs.find((c) => c.other_id === d.id);
    setAdding(false); setQ(''); setErr('');
    setCur({ id: ex?.id ?? '', with: d.id, kind: d.kind });
  };

  const curName = cur ? (convs.find((c) => c.other_id === cur.with)?.other_name ?? dir.find((d) => d.id === cur.with)?.name ?? 'Chat') : '';

  return (
    <div className="yk-page">
      <div className="yk-hero"><h1>Messages</h1><span className="yk-chip">Private</span></div>
      {err !== '' && <div className="cl-note is-err" role="alert" style={{ marginBottom: 12 }}>{err}</div>}
      <div className="cl-msgs">
        <section className="cl-panel">
          <div className="cl-bar"><h2 style={{ flex: 1 }}>Chats</h2><button type="button" className="cl-btn cl-small" onClick={() => { setAdding(!adding); setQ(''); }}>{adding ? 'Close' : 'New chat'}</button></div>
          {adding && (
            <>
              <input className="cl-in" type="search" placeholder="Search by name" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="cl-convs">
                {dir.length === 0 && <div className="cl-empty">No one found.</div>}
                {dir.map((d) => (
                  <button key={d.id} type="button" className="cl-conv" onClick={() => start(d)}>
                    <b>{d.name}{d.kind === 'staff' && <span className="cl-pill is-staff">staff</span>}</b>
                  </button>
                ))}
              </div>
            </>
          )}
          {!adding && (
            <div className="cl-convs">
              {convs.length === 0 && <div className="cl-empty">No chats yet. Press New chat.</div>}
              {convs.map((c) => (
                <button key={c.id} type="button" className={'cl-conv' + (cur?.id === c.id ? ' is-on' : '')} onClick={() => { setErr(''); setCur({ id: c.id, with: c.other_id, kind: c.other_kind }); }}>
                  <b>{c.other_name}{c.other_kind === 'staff' && <span className="cl-pill is-staff">staff</span>}{c.unread > 0 && <span className="cl-badge">{c.unread}</span>}</b>
                  <span>{c.last_body ?? ''}</span>
                </button>
              ))}
            </div>
          )}
          <p className="cl-fine">Only you and the other person can read a chat. Names are shown, never emails.</p>
        </section>
        {cur && (
          <section className="cl-panel" aria-label={'Chat with ' + curName}>
            <div className="cl-bar"><h2 style={{ flex: 1 }}>{curName}</h2><button type="button" className="cl-btn cl-ghost cl-small" onClick={() => setCur(null)}>Close chat</button></div>
            <div className="cl-thread" ref={box} role="log" aria-live="polite">
              {msgs.length === 0 && <div className="cl-empty">Say hello.</div>}
              {msgs.map((m) => <div key={m.id} className={'cl-bub' + (m.mine ? ' is-mine' : '')}>{m.body}<small>{hm(m.created_at)}{m.mine && m.read_at ? ' · read' : ''}</small></div>)}
            </div>
            <form className="cl-compose" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <textarea className="cl-in" rows={1} value={text} maxLength={2000} placeholder="Write a message" aria-label="Message" onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} />
              <button type="submit" className="cl-btn" disabled={busy || text.trim() === ''}>Send</button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
// yk-eof
