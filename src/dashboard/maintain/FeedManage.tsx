import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import ProgressRing from './ProgressRing';
import { Confirm, NoteBar, Panel, Switch } from './ui';
import type { Note } from './ui';

interface Com { id: string; post_id: string; name: string; body: string; status: 'pending' | 'approved' | 'hidden'; is_staff: boolean; created_at: string }
interface PostLite { id: string; title: string; like_count: number; comment_count: number; share_count: number; comments_open: boolean; author: string; author_role: string; published: boolean; review: string }
const when = (iso: string): string => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''; };

/** Comments, replies and numbers for the Updates page. */
export default function FeedManage({ brand }: { brand: string }) {
  const [list, setList] = useState<Com[] | 'loading' | 'missing'>('loading');
  const [posts, setPosts] = useState<PostLite[]>([]);
  const [auto, setAuto] = useState(false);
  const [cposts, setCposts] = useState(false);
  const [waiting, setWaiting] = useState<(PostLite & { body: string })[]>([]);
  const [note, setNote] = useState<Note>(null);
  const [show, setShow] = useState<'pending' | 'approved' | 'hidden'>('pending');
  const [reply, setReply] = useState<{ post: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [c, p, f] = await Promise.all([
      supabase.from('site_comments').select('id,post_id,name,body,status,is_staff,created_at').order('created_at', { ascending: false }).limit(120),
      supabase.from('site_posts').select('id,title,like_count,comment_count,share_count,comments_open,author,author_role,published,review').order('created_at', { ascending: false }).limit(60),
      supabase.from('site_config').select('value').eq('key', 'feed').maybeSingle(),
    ]);
    if (c.error || p.error) { setList('missing'); return; }
    setList((c.data ?? []) as Com[]); setPosts((p.data ?? []) as PostLite[]);
    const v = (f.data as { value?: { auto?: unknown; posts?: unknown } } | null)?.value;
    setAuto(v?.auto === true); setCposts(v?.posts === true);
    const w = await supabase.from('site_posts').select('id,title,body,like_count,comment_count,share_count,comments_open,author,author_role,published,review').eq('review', 'pending').order('created_at', { ascending: true }).limit(40);
    setWaiting(w.error ? [] : ((w.data ?? []) as (PostLite & { body: string })[]));
  }, []);
  useEffect(() => { void load(); }, [load]);

  const err = (t: string): void => setNote({ kind: 'err', text: t });
  const title = (id: string): string => posts.find((x) => x.id === id)?.title ?? 'A post';
  const setStatus = async (id: string, status: Com['status']): Promise<void> => {
    const { error } = await supabase.from('site_comments').update({ status }).eq('id', id);
    if (error) { err('Not saved: ' + error.message); return; }
    setNote({ kind: 'ok', text: status === 'approved' ? 'Approved. Visitors can see it.' : 'Hidden from visitors.' }); void load();
  };
  const del = async (id: string): Promise<void> => {
    const { error } = await supabase.from('site_comments').delete().eq('id', id);
    if (error) { err('Not deleted: ' + error.message); return; }
    setNote({ kind: 'ok', text: 'Comment deleted.' }); void load();
  };
  const sendReply = async (): Promise<void> => {
    if (!reply || reply.text.trim().length < 1) { err('Write your reply first.'); return; }
    setBusy(true);
    const { error } = await supabase.from('site_comments').insert({ post_id: reply.post, name: (brand || 'Yaks Trading Flow').slice(0, 40), body: reply.text.trim().slice(0, 500), status: 'approved', is_staff: true });
    setBusy(false);
    if (error) { err('Not sent: ' + error.message); return; }
    setReply(null); setNote({ kind: 'ok', text: 'Reply posted with the official badge.' }); void load();
  };
  // the two switches share one config row, so always read it first and keep the other value
  const saveCfg = async (change: { auto?: boolean; posts?: boolean }): Promise<boolean> => {
    const cur = await supabase.from('site_config').select('value').eq('key', 'feed').maybeSingle();
    const old = ((cur.data as { value?: Record<string, unknown> } | null)?.value) ?? {};
    const { error } = await supabase.from('site_config').upsert({ key: 'feed', value: { ...old, ...change } });
    if (error) { err('Not saved: ' + error.message); return false; }
    return true;
  };
  const saveAuto = async (v: boolean): Promise<void> => {
    setAuto(v);
    if (!(await saveCfg({ auto: v }))) { setAuto(!v); return; }
    setNote({ kind: 'ok', text: v ? 'New comments now show straight away.' : 'New comments now wait for your approval.' });
  };
  const savePosts = async (v: boolean): Promise<void> => {
    setCposts(v);
    if (!(await saveCfg({ posts: v }))) { setCposts(!v); return; }
    setNote({ kind: 'ok', text: v ? 'Client posts now go live straight away.' : 'Client posts now wait for your approval.' });
  };
  const decide = async (id: string, ok: boolean): Promise<void> => {
    const { error } = await supabase.from('site_posts').update(ok ? { published: true, review: 'ok' } : { published: false, review: 'declined' }).eq('id', id);
    if (error) { err('Not saved: ' + error.message); return; }
    setNote({ kind: 'ok', text: ok ? 'Approved. It is on the Updates page.' : 'Declined.' }); void load();
  };
  const delPost = async (id: string): Promise<void> => {
    const { error } = await supabase.from('site_posts').delete().eq('id', id);
    if (error) { err('Not deleted: ' + error.message); return; }
    setNote({ kind: 'ok', text: 'Post deleted.' }); void load();
  };
  const toggleOpen = async (p: PostLite): Promise<void> => {
    const { error } = await supabase.from('site_posts').update({ comments_open: !p.comments_open }).eq('id', p.id);
    if (error) { err('Not saved: ' + error.message); return; }
    void load();
  };

  if (list === 'loading') return <ProgressRing label="Loading" />;
  if (list === 'missing') return <Panel title="Feed" sub="Not switched on yet."><p className="mt-fine">Run yaks-supabase-feed.sql once in the Supabase SQL Editor, then open this screen again.</p></Panel>;
  const pending = list.filter((x) => x.status === 'pending').length;
  const rows = list.filter((x) => x.status === show);
  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      <Panel title="Posts from clients and administrators" sub="Clients write in their dashboard, under Website Posts.">
        <div className="ws-sw"><span>Client posts go live straight away</span><Switch checked={cposts} onChange={(v) => void savePosts(v)} label="Client posts go live straight away" /></div>
        <p className="mt-fine">Off means every client post waits here for you. Administrators always post straight away.</p>
        {waiting.length === 0 && <p className="mt-fine">No post is waiting.</p>}
        {waiting.map((p) => (
          <div key={p.id} className="mt-user">
            <div><strong>{p.title}</strong> <span className="mt-pill">{p.author_role}</span></div>
            <p className="mt-fine">By {p.author || 'a client'}</p>
            <p style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p>
            <div className="mt-bar">
              <button type="button" className="mt-btn mt-small" onClick={() => void decide(p.id, true)}>Approve</button>
              <button type="button" className="mt-btn is-ghost mt-small" onClick={() => void decide(p.id, false)}>Decline</button>
              <Confirm label="Delete" again="Tap again to delete" danger onYes={() => void delPost(p.id)} />
            </div>
          </div>
        ))}
      </Panel>
      <Panel title="Comments" sub="Visitors comment on the Updates page. You decide what stays.">
        <div className="ws-sw"><span>Show new comments straight away</span><Switch checked={auto} onChange={(v) => void saveAuto(v)} label="Show comments straight away" /></div>
        <p className="mt-fine">Links in comments are always refused. A visitor can send 4 comments in 10 minutes.</p>
        <div className="ws-views" role="tablist">
          {(['pending', 'approved', 'hidden'] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={show === k} className={'mt-btn mt-small' + (show === k ? '' : ' is-ghost')} onClick={() => setShow(k)}>{k === 'pending' ? 'Waiting' + (pending ? ' (' + pending + ')' : '') : k === 'approved' ? 'Showing' : 'Hidden'}</button>)}
        </div>
        {rows.length === 0 && <p className="mt-fine">Nothing here.</p>}
        {rows.map((c) => (
          <div key={c.id} className="mt-user">
            <div><strong>{c.is_staff ? brand + ' (official)' : c.name}</strong> <span className="mt-pill">{c.status}</span></div>
            <p className="mt-fine">On: {title(c.post_id)} · {when(c.created_at)}</p>
            <p>{c.body}</p>
            <div className="mt-bar">
              {c.status !== 'approved' && <button type="button" className="mt-btn mt-small" onClick={() => void setStatus(c.id, 'approved')}>Approve</button>}
              {c.status !== 'hidden' && <button type="button" className="mt-btn is-ghost mt-small" onClick={() => void setStatus(c.id, 'hidden')}>Hide</button>}
              {c.status === 'approved' && <button type="button" className="mt-btn is-ghost mt-small" onClick={() => setReply({ post: c.post_id, text: '' })}>Reply</button>}
              <Confirm label="Delete" again="Tap again to delete" danger onYes={() => void del(c.id)} />
            </div>
          </div>
        ))}
        {reply && (
          <div className="mt-form">
            <label>Reply on "{title(reply.post)}" as {brand}<textarea className="mt-in" rows={3} maxLength={500} value={reply.text} onChange={(e) => setReply({ ...reply, text: e.target.value })} /></label>
            <div className="mt-bar"><button type="button" className="mt-btn" disabled={busy} onClick={() => void sendReply()}>{busy ? 'Sending...' : 'Post reply'}</button><button type="button" className="mt-btn is-ghost" onClick={() => setReply(null)}>Cancel</button></div>
          </div>
        )}
      </Panel>
      <Panel title="How each post is doing" sub="Likes, comments and reposts counted on the website.">
        {posts.length === 0 && <p className="mt-fine">No posts yet.</p>}
        {posts.map((p) => (
          <div key={p.id} className="mt-user">
            <div><strong>{p.title}</strong>{p.author_role === 'client' && <> <span className="mt-pill">client</span></>}</div>
            <p className="mt-fine">Likes {p.like_count} · Comments {p.comment_count} · Reposts {p.share_count}</p>
            <div className="ws-sw"><span>Comments open</span><Switch checked={p.comments_open} onChange={() => void toggleOpen(p)} label="Comments open" /></div>
            {p.author_role === 'client' && <div className="mt-bar"><Confirm label="Delete post" again="Tap again to delete" danger onYes={() => void delPost(p.id)} /></div>}
          </div>
        ))}
      </Panel>
    </div>
  );
}
// yk-eof
