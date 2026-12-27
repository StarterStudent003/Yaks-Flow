import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { pingPerson, useInbox, usePair } from './live';
import './clients.css';

interface Conv { id: string; other_id: string; other_name: string; other_kind: string; last_body: string | null; last_at: string; unread: number }
interface Dir { id: string; name: string; kind: string }
interface Person { id: string; name: string; relation: string }
interface Msg { id: number; mine: boolean; body: string; created_at: string; read_at: string | null; pending?: boolean }
interface Cur { id: string; with: string; name: string; kind: string }

const hm = (iso: string): string => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dayKey = (iso: string): string => new Date(iso).toDateString();
function dayLabel(iso: string): string {
  const d = new Date(iso); const t = new Date();
  const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}
const when = (iso: string): string => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? hm(iso) : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

export default function MessagesPage() {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [dir, setDir] = useState<Dir[]>([]);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [cur, setCur] = useState<Cur | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [meId, setMeId] = useState('');
  const last = useRef(0);
  const curRef = useRef<Cur | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const ta = useRef<HTMLTextAreaElement | null>(null);

  const loadConvs = useCallback(async () => {
    const { data, error } = await supabase.rpc('msg_conversations_list');
    if (error) setErr(error.message); else setConvs((data ?? []) as Conv[]);
  }, []);
  useEffect(() => {
    void loadConvs();
    void supabase.rpc('msg_my_people').then(({ data }) => setPeople(((data ?? []) as Person[])));
    void supabase.auth.getUser().then(({ data }) => setMeId(data.user?.id ?? ''));
    const t = window.setInterval(() => { if (!document.hidden) void loadConvs(); }, 30000);
    return () => window.clearInterval(t);
  }, [loadConvs]);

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
    setMsgs((m) => (after === 0 ? add : [...m.filter((x) => !x.pending), ...add.filter((x) => !m.some((y) => y.id === x.id))]));
    void loadConvs();
  }, [loadConvs]);

  useEffect(() => {
    last.current = 0; setMsgs([]);
    if (!cur || cur.id === '') return;
    void pull(cur.id, 0);
    const t = window.setInterval(() => { if (!document.hidden) void pull(cur.id, last.current); }, 10000);
    return () => window.clearInterval(t);
  }, [cur, pull]);
  curRef.current = cur;
  const pair = usePair(meId, cur?.with ?? '');
  // A message for you arrives at once: the sender pings your inbox, then we fetch.
  useInbox(meId, (from) => {
    void loadConvs();
    const c = curRef.current;
    if (c && c.id !== '' && c.with === from) void pull(c.id, last.current);
    else if (c && c.id === '' && c.with === from) { void supabase.rpc('msg_conversations_list').then(({ data }) => { const x = ((data ?? []) as Conv[]).find((y) => y.other_id === from); if (x) setCur({ ...c, id: x.id }); }); }
  });
  useEffect(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }, [msgs]);
  useEffect(() => { const e = ta.current; if (e) { e.style.height = 'auto'; e.style.height = Math.min(120, e.scrollHeight) + 'px'; } }, [text]);

  const send = async () => {
    const body = text.trim();
    if (!cur || body === '' || busy) return;
    setBusy(true); setErr('');
    const temp: Msg = { id: -Date.now(), mine: true, body, created_at: new Date().toISOString(), read_at: null, pending: true };
    setMsgs((m) => [...m, temp]); setText('');
    const { error } = await supabase.rpc('msg_send', { p_to: cur.with, p_body: body });
    setBusy(false);
    if (error) { setErr(error.message); setMsgs((m) => m.filter((x) => x.id !== temp.id)); setText(body); return; }
    if (meId !== '') pingPerson(cur.with, meId);
    const { data } = await supabase.rpc('msg_conversations_list');
    const list = (data ?? []) as Conv[];
    setConvs(list);
    const c = list.find((x) => x.other_id === cur.with);
    if (c && cur.id === '') setCur({ ...cur, id: c.id });
    else if (c) void pull(c.id, last.current);
  };

  const open = (id: string, other: string, name: string, kind: string) => {
    setAdding(false); setQ(''); setErr('');
    const ex = convs.find((c) => c.other_id === other);
    setCur({ id: id !== '' ? id : (ex?.id ?? ''), with: other, name, kind });
  };

  const showThread = cur !== null;
  return (
    <div className="yk-page">
      <div className="yk-hero"><h1>Messages</h1><span className="yk-chip">Private</span></div>
      {err !== '' && <div className="cl-note is-err" role="alert" style={{ marginBottom: 12 }}>{err}</div>}
      <div className={'cl-msgs' + (showThread ? ' has-thread' : '')}>
        <section className="cl-panel cl-side">
          <div className="cl-bar"><h2 style={{ flex: 1 }}>Chats</h2><button type="button" className="cl-btn cl-small" onClick={() => { setAdding(!adding); setQ(''); }}>{adding ? 'Close' : 'New chat'}</button></div>
          {adding && (
            <>
              <input className="cl-in" type="search" placeholder="Search by name" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="cl-convs">
                {dir.length === 0 && <div className="cl-empty">No one found.</div>}
                {dir.map((d) => (
                  <button key={d.id} type="button" className="cl-conv" onClick={() => open('', d.id, d.name, d.kind)}>
                    <b>{d.name}{d.kind === 'staff' && <span className="cl-pill is-staff">staff</span>}</b>
                  </button>
                ))}
              </div>
            </>
          )}
          {!adding && people.length > 0 && (
            <div className="cl-convs">
              <h3 className="cl-sub">{people[0]?.relation === 'mentor' ? 'Your mentors' : 'Your clients'}</h3>
              {people.map((p) => (
                <button key={p.relation + p.id} type="button" className="cl-conv is-mentor" onClick={() => open('', p.id, p.name, p.relation === 'mentor' ? 'staff' : 'client')}>
                  <b>{p.name}<span className="cl-pill is-staff">{p.relation === 'mentor' ? 'mentor' : 'your client'}</span></b>
                  <span>Tap to message</span>
                </button>
              ))}
            </div>
          )}
          {!adding && (
            <div className="cl-convs">
              {convs.length > 0 && <h3 className="cl-sub">Recent</h3>}
              {convs.length === 0 && people.length === 0 && <div className="cl-empty">No chats yet. Press New chat.</div>}
              {convs.map((c) => (
                <button key={c.id} type="button" className={'cl-conv' + (cur?.id === c.id ? ' is-on' : '')} onClick={() => open(c.id, c.other_id, c.other_name, c.other_kind)}>
                  <b>{c.other_name}{c.other_kind === 'staff' && <span className="cl-pill is-staff">staff</span>}{c.unread > 0 && <span className="cl-badge">{c.unread}</span>}<time>{when(c.last_at)}</time></b>
                  <span>{c.last_body ?? ''}</span>
                </button>
              ))}
            </div>
          )}
          <p className="cl-fine">Only you and the other person can read a chat. Names are shown, never emails.</p>
        </section>
        {cur && (
          <section className="cl-panel cl-chat" aria-label={'Chat with ' + cur.name}>
            <div className="cl-bar">
              <button type="button" className="cl-btn cl-ghost cl-small cl-back" onClick={() => setCur(null)} aria-label="Back to chats"><ArrowLeft size={16} aria-hidden="true" /> Chats</button>
              <h2 style={{ flex: 1 }}>{cur.name}</h2>
              {cur.kind === 'staff' && <span className="cl-pill is-staff">staff</span>}
              <small className={'cl-live' + (pair.typing ? ' is-typing' : '')} aria-live="polite">{pair.typing ? 'typing…' : pair.online ? 'Online' : ''}</small>
            </div>
            <div className="cl-thread" ref={box} role="log" aria-live="polite">
              {msgs.length === 0 && <div className="cl-empty">Say hello to {cur.name}.</div>}
              {msgs.map((m, i) => (
                <div key={m.id} style={{ display: 'contents' }}>
                  {(i === 0 || dayKey(msgs[i - 1]?.created_at ?? m.created_at) !== dayKey(m.created_at)) && <div className="cl-day">{dayLabel(m.created_at)}</div>}
                  <div className={'cl-bub' + (m.mine ? ' is-mine' : '') + (m.pending ? ' is-pending' : '')}>{m.body}<small>{hm(m.created_at)}{m.mine ? (m.pending ? ' · sending' : m.read_at ? ' · read' : pair.online ? ' · delivered' : ' · sent') : ''}</small></div>
                </div>
              ))}
            </div>
            <form className="cl-compose" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <textarea ref={ta} className="cl-in" rows={1} value={text} maxLength={2000} placeholder="Write a message" aria-label="Message" onChange={(e) => { setText(e.target.value); if (e.target.value !== '') pair.sendTyping(); }}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); void send(); } }} />
              <button type="submit" className="cl-btn cl-send" disabled={busy || text.trim() === ''} aria-label="Send"><Send size={18} aria-hidden="true" /></button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
// yk-eof
