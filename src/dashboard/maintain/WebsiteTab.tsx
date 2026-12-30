import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Confirm, NoteBar, Panel, Switch } from './ui';
import type { Note } from './ui';
import { SOCIALS, safeUrl } from '../site/icons';
import type { SocialId } from '../site/icons';
import { DEFAULT_CONFIG, cleanConfig } from '../site/data';
import type { SiteConfig, Trader } from '../site/data';
import SiteManage from './SiteManage';
import FeedManage from './FeedManage';
import AdsManage from './AdsManage';
import type { ManageView } from './SiteManage';
import './website.css';

interface Row { id: string; title: string; body: string; kind: string; image: string; pinned: boolean; published: boolean; created_at: string; author?: string; repost_from?: string; source_url?: string; comments_open?: boolean; like_count?: number; comment_count?: number; share_count?: number }
const KINDS = ['update', 'market', 'education', 'notice'] as const;
const BLANK = { title: '', body: '', kind: 'update', image: '', pinned: false, published: true, author: '', repost_from: '', source_url: '', comments_open: true };

/** Makes a big photo small before it is uploaded, so the website loads fast. A failure keeps the original. */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext('2d');
    if (!g) return file;
    g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.82));
    return blob && blob.type === 'image/webp' && blob.size < file.size ? new File([blob], 'photo.webp', { type: 'image/webp' }) : file;
  } catch { return file; }
}

async function upload(original: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(original.type)) throw new Error('Use a JPG, PNG or WebP photo.');
  if (original.size > 25 * 1024 * 1024) throw new Error('The photo is over 25 MB. Choose a smaller one.');
  const file = await shrink(original);
  if (file.size > 5 * 1024 * 1024) throw new Error('The photo is still over 5 MB. Choose a smaller one.');
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const { error } = await supabase.storage.from('site-media').upload(path, file, { contentType: file.type, cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return supabase.storage.from('site-media').getPublicUrl(path).data.publicUrl;
}

function Photo({ value, label, onChange, onErr }: { value: string; label: string; onChange: (u: string) => void; onErr: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="ws-photo">
      {value ? <img src={value} alt="" width={96} height={64} style={{ objectFit: 'cover' }} /> : <span aria-hidden="true">No photo</span>}
      <label className="mt-btn is-ghost mt-small">{busy ? 'Uploading...' : 'Upload ' + label}
        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy} onChange={(ev) => {
          const f = ev.target.files?.[0]; ev.target.value = '';
          if (!f) return;
          setBusy(true);
          void upload(f).then(onChange).catch((e: unknown) => onErr(e instanceof Error ? e.message : 'Upload failed')).finally(() => setBusy(false));
        }} /></label>
      {value && <button type="button" className="mt-btn is-ghost mt-small" onClick={() => onChange('')}>Remove</button>}
    </div>
  );
}

function Links({ v, onChange }: { v: Partial<Record<SocialId, string>>; onChange: (n: Partial<Record<SocialId, string>>) => void }) {
  return (
    <div className="ws-links">
      {SOCIALS.map((s) => (
        <label key={s.id}>{s.label}
          <input className="mt-in" inputMode="url" autoCapitalize="none" autoComplete="off" placeholder={s.hint} value={v[s.id] ?? ''} maxLength={300} onChange={(ev) => onChange({ ...v, [s.id]: ev.target.value })} />
        </label>
      ))}
    </div>
  );
}

const VIEWS = [['content', 'Content'], ['pages', 'Pages'], ['legal', 'Legal'], ['cookies', 'Cookies'], ['look', 'Design'], ['history', 'History'], ['feed', 'Feed'], ['ads', 'Ads']] as const;

export default function WebsiteTab() {
  const [view, setView] = useState<'content' | 'feed' | 'ads' | ManageView>('content');
  const [cfg, setCfg] = useState<SiteConfig>(DEFAULT_CONFIG);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [f, setF] = useState(BLANK);
  const [edit, setEdit] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [c, p] = await Promise.all([
      supabase.from('site_config').select('value').eq('key', 'site').maybeSingle(),
      supabase.from('site_posts').select('*').order('created_at', { ascending: false }).limit(60),
    ]);
    if (c.error || p.error) { setNote({ kind: 'err', text: 'Could not load the website data. Run the 1.0.36 SQL file in Supabase first.' }); return; }
    if (c.data) setCfg(cleanConfig((c.data as { value: unknown }).value));
    setRows((p.data ?? []) as Row[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const err = (m: string) => setNote({ kind: 'err', text: m });
  const saveCfg = async () => {
    setBusy(true); setNote(null);
    const clean = cleanConfig(cfg);
    const { error } = await supabase.from('site_config').upsert({ key: 'site', value: clean });
    setBusy(false);
    if (error) { err('Not saved: ' + error.message); return; }
    try { localStorage.removeItem('yk.site.cfg.v1'); } catch { /* none */ }
    setCfg(clean); setNote({ kind: 'ok', text: 'Website details saved. Visitors see them on their next load.' });
  };
  const setTrader = (i: number, t: Partial<Trader>) => setCfg({ ...cfg, traders: cfg.traders.map((x, j) => (j === i ? { ...x, ...t } : x)) });

  const savePost = async () => {
    if (f.title.trim().length < 2 || f.body.trim().length < 2) { err('Write a title and a message.'); return; }
    setBusy(true); setNote(null);
    const rec = { title: f.title.trim().slice(0, 140), body: f.body.trim().slice(0, 4000), kind: f.kind, image: safeUrl(f.image), pinned: f.pinned, published: f.published, author: f.author.trim().slice(0, 60), repost_from: f.repost_from.trim().slice(0, 80), source_url: safeUrl(f.source_url), comments_open: f.comments_open };
    const run = (r: Record<string, unknown>) => (edit ? supabase.from('site_posts').update(r).eq('id', edit) : supabase.from('site_posts').insert(r));
    let { error } = await run(rec);
    let plain = false;
    if (error && /column|schema cache/i.test(error.message)) { // the feed SQL has not been run yet: save the basic post
      const { title, body, kind, image, pinned, published } = rec;
      ({ error } = await run({ title, body, kind, image, pinned, published })); plain = !error;
    }
    setBusy(false);
    if (error) { err('Not saved: ' + error.message); return; }
    setF(BLANK); setEdit(null); setNote({ kind: 'ok', text: (edit ? 'Post updated.' : 'Post added.') + (plain ? ' Run yaks-supabase-feed.sql in Supabase to turn on reposts and comments.' : '') }); void load();
  };
  const del = async (id: string) => {
    const { error } = await supabase.from('site_posts').delete().eq('id', id);
    if (error) { err('Not deleted: ' + error.message); return; }
    setNote({ kind: 'ok', text: 'Post deleted.' }); void load();
  };

  return (
    <div className="mt-stack ws">
      <div className="ws-views" role="tablist" aria-label="Website areas">{VIEWS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={view === k} className={'mt-btn mt-small' + (view === k ? '' : ' is-ghost')} onClick={() => setView(k)}>{label}</button>)}</div>
      <div className="ws-sw"><span>The public website</span><a className="mt-btn is-ghost mt-small" href="https://yaks-trading-flow.web.app" target="_blank" rel="noopener noreferrer">Open the website</a></div>
      {view === 'feed' && <FeedManage brand={cfg.brand} />}
      {view === 'ads' && <AdsManage />}
      {view !== 'content' && view !== 'feed' && view !== 'ads' && <SiteManage view={view} brand={cfg.brand} email={cfg.email} photo={(value, label, onChange, onErr) => <Photo value={value} label={label} onChange={onChange} onErr={onErr} />} />}
      {view === 'content' && <>
      <NoteBar note={note} />
      <Panel title="Website updates" sub="Posts appear in the Updates section of the public website.">
        <div className="mt-form">
          <label>Title<input className="mt-in" value={f.title} maxLength={140} onChange={(ev) => setF({ ...f, title: ev.target.value })} /></label>
          <label>Message<textarea className="mt-in" rows={4} value={f.body} maxLength={4000} onChange={(ev) => setF({ ...f, body: ev.target.value })} /></label>
          <label>Type<select className="mt-in" value={f.kind} onChange={(ev) => setF({ ...f, kind: ev.target.value })}>{KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
          <Photo value={f.image} label="picture" onChange={(u) => setF({ ...f, image: u })} onErr={err} />
          <label>Posted by (empty = the group name)<input className="mt-in" value={f.author} maxLength={60} onChange={(ev) => setF({ ...f, author: ev.target.value })} /></label>
          <label>Repost from (empty = not a repost)<input className="mt-in" value={f.repost_from} maxLength={80} placeholder="For example Yalerimafx" onChange={(ev) => setF({ ...f, repost_from: ev.target.value })} /></label>
          <label>Link to the original (optional)<input className="mt-in" inputMode="url" autoCapitalize="none" value={f.source_url} maxLength={600} placeholder="https://" onChange={(ev) => setF({ ...f, source_url: ev.target.value })} /></label>
          <div className="ws-sw"><span>Visitors can comment</span><Switch checked={f.comments_open} onChange={(v) => setF({ ...f, comments_open: v })} label="Comments open" /></div>
          <div className="ws-sw"><span>Pinned to the top</span><Switch checked={f.pinned} onChange={(v) => setF({ ...f, pinned: v })} label="Pinned" /></div>
          <div className="ws-sw"><span>Published (visible)</span><Switch checked={f.published} onChange={(v) => setF({ ...f, published: v })} label="Published" /></div>
          <div className="mt-bar">
            <button type="button" className="mt-btn" disabled={busy} onClick={() => void savePost()}>{edit ? 'Save changes' : 'Add post'}</button>
            {edit && <button type="button" className="mt-btn is-ghost" onClick={() => { setEdit(null); setF(BLANK); }}>Cancel</button>}
          </div>
        </div>
        {rows.length === 0 && <p className="mt-fine">No posts yet.</p>}
        {rows.map((r) => (
          <div key={r.id} className="mt-user">
            <div><strong>{r.title}</strong> <span className="mt-pill">{r.kind}</span> {r.pinned && <span className="mt-pill">pinned</span>} {!r.published && <span className="mt-pill is-bad">hidden</span>} {r.repost_from && <span className="mt-pill">repost</span>}</div>
            <p className="mt-fine">Likes {r.like_count ?? 0} · Comments {r.comment_count ?? 0} · Reposts {r.share_count ?? 0}</p>
            <div className="mt-bar">
              <button type="button" className="mt-btn is-ghost" onClick={() => { setEdit(r.id); setF({ title: r.title, body: r.body, kind: r.kind, image: r.image, pinned: r.pinned, published: r.published, author: r.author ?? '', repost_from: r.repost_from ?? '', source_url: r.source_url ?? '', comments_open: r.comments_open !== false }); window.scrollTo({ top: 0 }); }}>Edit</button>
              <Confirm label="Delete" again="Tap again to delete" danger onYes={() => void del(r.id)} />
            </div>
          </div>
        ))}
      </Panel>

      <Panel title="Website details" sub="Brand, welcome text, photos and links shown on the public website.">
        <div className="mt-form">
          <label>Group name<input className="mt-in" value={cfg.brand} maxLength={40} onChange={(ev) => setCfg({ ...cfg, brand: ev.target.value })} /></label>
          <label>Headline sentence<input className="mt-in" value={cfg.tagline} maxLength={140} onChange={(ev) => setCfg({ ...cfg, tagline: ev.target.value })} /></label>
          <label>About the group<textarea className="mt-in" rows={4} value={cfg.about} maxLength={900} onChange={(ev) => setCfg({ ...cfg, about: ev.target.value })} /></label>
          <label>Contact email (shown publicly)<input className="mt-in" type="email" inputMode="email" autoCapitalize="none" value={cfg.email} maxLength={120} onChange={(ev) => setCfg({ ...cfg, email: ev.target.value })} /></label>
          <h3 className="ws-h">Main photo (home page)</h3>
          <Photo value={cfg.heroImage} label="main photo" onChange={(u) => setCfg({ ...cfg, heroImage: u })} onErr={err} />
          <h3 className="ws-h">Group social links</h3>
          <Links v={cfg.socials} onChange={(n) => setCfg({ ...cfg, socials: n })} />
        </div>
      </Panel>

      {cfg.traders.map((t, i) => (
        <Panel key={i} title={t.name || 'Trader ' + (i + 1)} sub="Shown in the Traders section.">
          <div className="mt-form">
            <label>Name<input className="mt-in" value={t.name} maxLength={60} onChange={(ev) => setTrader(i, { name: ev.target.value })} /></label>
            <label>Role<input className="mt-in" value={t.role} maxLength={60} onChange={(ev) => setTrader(i, { role: ev.target.value })} /></label>
            <label>Short bio<textarea className="mt-in" rows={3} value={t.bio} maxLength={400} onChange={(ev) => setTrader(i, { bio: ev.target.value })} /></label>
            <Photo value={t.photo} label="photo" onChange={(u) => setTrader(i, { photo: u })} onErr={err} />
            <Links v={t.links} onChange={(n) => setTrader(i, { links: n })} />
          </div>
        </Panel>
      ))}
      <div className="mt-bar ws-save"><button type="button" className="mt-btn" disabled={busy} onClick={() => void saveCfg()}>{busy ? 'Saving...' : 'Save website details'}</button></div>
      </>}
    </div>
  );
}
// yk-eof
