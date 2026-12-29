import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { useWho } from '../clients/who';
import '../clients/clients.css';
import ProgressRing from '../maintain/ProgressRing';

type Review = 'ok' | 'pending' | 'declined';
interface Mine { id: string; title: string; kind: string; created_at: string; published: boolean; review: Review; like_count: number; comment_count: number; share_count: number }
interface Wait { id: string; title: string; body: string; kind: string; image: string; author: string; author_role: string; created_at: string }
interface Com { id: string; post_id: string; name: string; body: string; status: 'pending' | 'approved' | 'hidden'; created_at: string }
type Note = { kind: 'ok' | 'err'; text: string } | null;
const when = (iso: string): string => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''; };

async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext('2d');
    if (!g) return file;
    g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.82));
    return blob && blob.type === 'image/webp' && blob.size < file.size ? new File([blob], 'photo.webp', { type: 'image/webp' }) : file;
  } catch { return file; }
}

function Bar({ note }: { note: Note }) { return note ? <div className={'cl-note is-' + note.kind} role={note.kind === 'err' ? 'alert' : 'status'}>{note.text}</div> : null; }

/** Write a post for the public Updates page. Staff also look after what clients write. */
export default function PostsPage() {
  const { user, profile } = useAuth();
  const who = useWho();
  const uid = user?.id ?? '';
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kind, setKind] = useState('update');
  const [image, setImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [mine, setMine] = useState<Mine[]>([]);
  const [wait, setWait] = useState<Wait[]>([]);
  const [coms, setComs] = useState<Com[]>([]);
  const [off, setOff] = useState(false);
  const isClient = who.role === 'client';

  const load = useCallback(async () => {
    if (!uid) return;
    const m = await supabase.from('site_posts').select('id,title,kind,created_at,published,review,like_count,comment_count,share_count').eq('author_id', uid).order('created_at', { ascending: false }).limit(40);
    if (m.error) { setOff(true); return; }
    setOff(false); setMine((m.data ?? []) as Mine[]);
    if (who.staff) {
      const [w, c] = await Promise.all([
        supabase.from('site_posts').select('id,title,body,kind,image,author,author_role,created_at').eq('review', 'pending').order('created_at', { ascending: true }).limit(40),
        supabase.from('site_comments').select('id,post_id,name,body,status,created_at').eq('status', 'pending').order('created_at', { ascending: true }).limit(40),
      ]);
      setWait((w.data ?? []) as Wait[]); setComs((c.data ?? []) as Com[]);
    }
  }, [uid, who.staff]);
  useEffect(() => { if (who.ready) void load(); }, [who.ready, load]);

  const pick = async (f: File | undefined): Promise<void> => {
    if (!f || !uid) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setNote({ kind: 'err', text: 'Use a JPG, PNG or WebP picture.' }); return; }
    setBusy(true); setNote(null);
    const file = await shrink(f);
    if (file.size > 3 * 1024 * 1024) { setBusy(false); setNote({ kind: 'err', text: 'The picture is over 3 MB. Choose a smaller one.' }); return; }
    const path = uid + '/' + Date.now() + (file.type === 'image/webp' ? '.webp' : file.type === 'image/png' ? '.png' : '.jpg');
    const up = await supabase.storage.from('post-media').upload(path, file, { contentType: file.type, upsert: false });
    setBusy(false);
    if (up.error) { setNote({ kind: 'err', text: 'Picture not added: ' + up.error.message }); return; }
    setImage(supabase.storage.from('post-media').getPublicUrl(path).data.publicUrl);
  };

  const send = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (busy) return;
    if (title.trim().length < 3) { setNote({ kind: 'err', text: 'Write a title of at least 3 letters.' }); return; }
    if (body.trim().length < 1) { setNote({ kind: 'err', text: 'Write your message.' }); return; }
    setBusy(true); setNote(null);
    const { data, error } = await supabase.rpc('site_post_submit', { p_title: title.trim(), p_body: body.trim(), p_kind: kind, p_image: image });
    setBusy(false);
    if (error) { setNote({ kind: 'err', text: /site_post_submit/.test(error.message) ? 'Posting is not switched on yet. Ask the owner to run the feed SQL.' : error.message }); return; }
    const live = (data as { live?: boolean } | null)?.live === true;
    setNote({ kind: 'ok', text: live ? 'Your post is live on the Updates page.' : 'Sent. Your post will show on the Updates page after an administrator approves it.' });
    setTitle(''); setBody(''); setImage(''); void load();
  };

  const patch = async (table: 'site_posts' | 'site_comments', id: string, change: Record<string, unknown>, ok: string): Promise<void> => {
    const { error } = await supabase.from(table).update(change).eq('id', id);
    if (error) { setNote({ kind: 'err', text: error.message }); return; }
    setNote({ kind: 'ok', text: ok }); void load();
  };
  const del = async (table: 'site_posts' | 'site_comments', id: string): Promise<void> => {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) { setNote({ kind: 'err', text: error.message }); return; }
    setNote({ kind: 'ok', text: 'Deleted.' }); void load();
  };

  if (!who.ready) return <div className="yk-page"><div className="yk-hero"><h1>Website posts</h1></div><ProgressRing label="Loading" /></div>;
  return (
    <div className="yk-page">
      <div className="yk-hero"><h1>Website posts</h1><span className="yk-chip">{who.staff ? 'Staff' : isClient ? 'Client' : 'Member'}</span></div>
      <div className="cl-stack">
        <Bar note={note} />
        {off && <section className="cl-panel"><h2>Not switched on yet</h2><p>The owner needs to run yaks-supabase-feed.sql once in Supabase. After that you can post here.</p></section>}
        {!off && (
          <section className="cl-panel">
            <h2>Write a post</h2>
            <p>It appears on the public Updates page{isClient ? ' after an administrator approves it. Do not put links or private details in it' : ''}. Visitors can like it and comment.</p>
            <form className="cl-form" onSubmit={(e) => void send(e)} noValidate>
              <label>Title<input className="cl-in" maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
              <label>Message<textarea className="cl-in" rows={5} maxLength={isClient ? 2000 : 4000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
              <label>Type<select className="cl-in" value={kind} onChange={(e) => setKind(e.target.value)}><option value="update">Update</option><option value="market">Market</option><option value="education">Learn</option>{!isClient && <option value="notice">Notice</option>}</select></label>
              <div className="cl-bar">
                <label className="cl-btn cl-ghost cl-small" style={{ cursor: 'pointer' }}><ImagePlus size={16} aria-hidden="true" />&nbsp;{image ? 'Change picture' : 'Add picture'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
                {image && <><img src={image} alt="" width={56} height={40} style={{ objectFit: 'cover', borderRadius: 8 }} /><button type="button" className="cl-btn cl-danger cl-small" aria-label="Remove picture" onClick={() => setImage('')}><X size={16} /></button></>}
              </div>
              <div className="cl-bar"><button type="submit" className="cl-btn" disabled={busy}>{busy ? 'Please wait...' : 'Post'}</button></div>
              <p className="cl-fine">Posting as {profile?.full_name || 'you'}{isClient ? ' (shown as first name and initial)' : ''}.</p>
            </form>
          </section>
        )}
        {who.staff && !off && (
          <section className="cl-panel">
            <h2>Posts waiting for approval{wait.length > 0 && <span className="cl-badge">{wait.length}</span>}</h2>
            {wait.length === 0 && <div className="cl-empty">Nothing is waiting.</div>}
            {wait.map((p) => (
              <div key={p.id} className="cl-row">
                <div><b>{p.title}</b><span className="cl-pill">{p.kind}</span></div>
                <small>{p.author || 'Client'} · {when(p.created_at)}</small>
                <p style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p>
                {p.image && <img src={p.image} alt="" style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 10, objectFit: 'cover' }} />}
                <div className="cl-bar">
                  <button type="button" className="cl-btn cl-small" onClick={() => void patch('site_posts', p.id, { published: true, review: 'ok' }, 'Approved. It is on the Updates page now.')}>Approve</button>
                  <button type="button" className="cl-btn cl-ghost cl-small" onClick={() => void patch('site_posts', p.id, { published: false, review: 'declined' }, 'Declined.')}>Decline</button>
                  <button type="button" className="cl-btn cl-danger cl-small" onClick={() => void del('site_posts', p.id)}>Delete</button>
                </div>
              </div>
            ))}
          </section>
        )}
        {who.staff && !off && (
          <section className="cl-panel">
            <h2>Comments waiting{coms.length > 0 && <span className="cl-badge">{coms.length}</span>}</h2>
            {coms.length === 0 && <div className="cl-empty">No comments are waiting.</div>}
            {coms.map((c) => (
              <div key={c.id} className="cl-row">
                <div><b>{c.name}</b></div><small>{when(c.created_at)}</small>
                <p style={{ whiteSpace: 'pre-wrap' }}>{c.body}</p>
                <div className="cl-bar">
                  <button type="button" className="cl-btn cl-small" onClick={() => void patch('site_comments', c.id, { status: 'approved' }, 'Comment approved.')}>Approve</button>
                  <button type="button" className="cl-btn cl-ghost cl-small" onClick={() => void patch('site_comments', c.id, { status: 'hidden' }, 'Comment hidden.')}>Hide</button>
                  <button type="button" className="cl-btn cl-danger cl-small" onClick={() => void del('site_comments', c.id)}>Delete</button>
                </div>
              </div>
            ))}
            <p className="cl-fine">The owner can also reply to comments and switch comments on or off for each post in the owner console, Website, Feed.</p>
          </section>
        )}
        {!off && (
          <section className="cl-panel">
            <h2>My posts</h2>
            {mine.length === 0 && <div className="cl-empty">You have not posted yet.</div>}
            {mine.map((p) => (
              <div key={p.id} className="cl-row">
                <div><b>{p.title}</b><span className={'cl-pill' + (p.review === 'declined' ? ' is-bad' : '')}>{p.review === 'pending' ? 'waiting for approval' : p.review === 'declined' ? 'declined' : p.published ? 'live' : 'hidden'}</span></div>
                <small>{when(p.created_at)} · Likes {p.like_count} · Comments {p.comment_count} · Reposts {p.share_count}</small>
                <div className="cl-bar"><button type="button" className="cl-btn cl-danger cl-small" onClick={() => void del('site_posts', p.id)}>Delete</button></div>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
// yk-eof
