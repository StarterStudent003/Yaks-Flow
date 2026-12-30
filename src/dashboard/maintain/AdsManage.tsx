import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ImagePlus, Megaphone, Pause, Pencil, Play } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import ProgressRing from './ProgressRing';
import { Confirm, NoteBar, Panel, Switch } from './ui';
import type { Note } from './ui';
import { AdView } from '../ads/AdSlot';
import { FORMATS, PLACES, safeHref } from '../ads/ads';
import type { AdRow, Format } from '../ads/ads';

const COLS = 'id,title,body,image,cta_label,cta_url,format,places,weight,sponsor,active,starts_at,ends_at,views,clicks,created_at';
interface Form { title: string; body: string; image: string; cta_label: string; cta_url: string; format: Format; places: string[]; weight: number; sponsor: string; active: boolean; starts: string; ends: string }
const BLANK: Form = { title: '', body: '', image: '', cta_label: 'Learn more', cta_url: '', format: 'card', places: ['website'], weight: 3, sponsor: '', active: true, starts: '', ends: '' };
const toLocal = (iso: string | null): string => { if (!iso) return ''; const d = new Date(iso); if (!Number.isFinite(d.getTime())) return ''; const p = (n: number): string => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const toIso = (v: string): string | null => { if (!v) return null; const d = new Date(v); return Number.isFinite(d.getTime()) ? d.toISOString() : null; };
const ctr = (a: AdRow): string => (a.views > 0 ? ((a.clicks / a.views) * 100).toFixed(1) + '%' : '0%');
function status(a: AdRow): { t: string; live: boolean } {
  const now = Date.now();
  if (!a.active) return { t: 'Paused', live: false };
  if (a.starts_at && Date.parse(a.starts_at) > now) return { t: 'Scheduled', live: false };
  if (a.ends_at && Date.parse(a.ends_at) <= now) return { t: 'Finished', live: false };
  return { t: 'Live', live: true };
}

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
    return blob && blob.type === 'image/webp' && blob.size < file.size ? new File([blob], 'ad.webp', { type: 'image/webp' }) : file;
  } catch { return file; }
}

/** Run advertisements: create, schedule, pause and see views and clicks. Ads show on the website and in both dashboards. */
export default function AdsManage() {
  const [rows, setRows] = useState<AdRow[] | 'loading' | 'missing'>('loading');
  const [f, setF] = useState<Form>(BLANK);
  const [edit, setEdit] = useState<string | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const err = (t: string): void => setNote({ kind: 'err', text: t });

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('site_ads').select(COLS).order('created_at', { ascending: false }).limit(200);
    if (error) { setRows('missing'); return; }
    setRows((data ?? []) as AdRow[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => {
    const l = Array.isArray(rows) ? rows : [];
    const v = l.reduce((n, a) => n + a.views, 0), c = l.reduce((n, a) => n + a.clicks, 0);
    return { live: l.filter((a) => status(a).live).length, v, c, r: v > 0 ? ((c / v) * 100).toFixed(1) + '%' : '0%' };
  }, [rows]);

  const upload = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { err('Use a JPG, PNG or WebP picture.'); return; }
    setBusy(true); setNote(null);
    const small = await shrink(file);
    if (small.size > 5 * 1024 * 1024) { setBusy(false); err('The picture is over 5 MB. Choose a smaller one.'); return; }
    const ext = small.type === 'image/png' ? 'png' : small.type === 'image/webp' ? 'webp' : 'jpg';
    const path = 'ad-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
    const up = await supabase.storage.from('site-media').upload(path, small, { contentType: small.type, cacheControl: '31536000' });
    setBusy(false);
    if (up.error) { err('Picture not added: ' + up.error.message); return; }
    setF((x) => ({ ...x, image: supabase.storage.from('site-media').getPublicUrl(path).data.publicUrl }));
  };

  const save = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (busy) return;
    if (f.title.trim().length < 2) { err('Write a headline of at least 2 letters.'); return; }
    if (f.places.length === 0) { err('Choose where the ad runs.'); return; }
    if (f.cta_url.trim() && !safeHref(f.cta_url)) { err('The button link must start with https:// or be a page on this site such as /course.'); return; }
    if (f.starts && f.ends && Date.parse(f.ends) <= Date.parse(f.starts)) { err('The end must be after the start.'); return; }
    setBusy(true); setNote(null);
    const row = { title: f.title.trim(), body: f.body.trim(), image: f.image, cta_label: f.cta_label.trim() || 'Learn more', cta_url: f.cta_url.trim(), format: f.format, places: f.places, weight: f.weight, sponsor: f.sponsor.trim(), active: f.active, starts_at: toIso(f.starts), ends_at: toIso(f.ends) };
    const { error } = edit ? await supabase.from('site_ads').update({ ...row, updated_at: new Date().toISOString() }).eq('id', edit) : await supabase.from('site_ads').insert(row);
    setBusy(false);
    if (error) { err('Not saved: ' + error.message); return; }
    setNote({ kind: 'ok', text: edit ? 'Ad updated.' : 'Ad created.' }); setF(BLANK); setEdit(null); void load();
  };
  const toggle = async (a: AdRow): Promise<void> => {
    const { error } = await supabase.from('site_ads').update({ active: !a.active, updated_at: new Date().toISOString() }).eq('id', a.id);
    if (error) { err(error.message); return; }
    setNote({ kind: 'ok', text: a.active ? 'Ad paused.' : 'Ad is running.' }); void load();
  };
  const del = async (id: string): Promise<void> => {
    const { error } = await supabase.from('site_ads').delete().eq('id', id);
    if (error) { err(error.message); return; }
    setNote({ kind: 'ok', text: 'Ad deleted.' }); if (edit === id) { setEdit(null); setF(BLANK); } void load();
  };
  const start = (a: AdRow): void => { setEdit(a.id); setF({ title: a.title, body: a.body, image: a.image, cta_label: a.cta_label, cta_url: a.cta_url, format: a.format, places: a.places, weight: a.weight, sponsor: a.sponsor, active: a.active, starts: toLocal(a.starts_at), ends: toLocal(a.ends_at) }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const flip = (p: string): void => setF((x) => ({ ...x, places: x.places.includes(p) ? x.places.filter((y) => y !== p) : [...x.places, p] }));

  if (rows === 'loading') return <ProgressRing label="Loading ads" />;
  if (rows === 'missing') return <Panel title="Ads" sub="Not switched on yet."><p className="mt-fine">Run yaks-supabase-ads.sql once in the Supabase SQL Editor, then open this tab again.</p></Panel>;
  const preview = { id: 'preview', title: f.title || 'Your headline appears here', body: f.body, image: f.image, cta_label: f.cta_label || 'Learn more', cta_url: f.cta_url || '/', format: f.format, places: f.places, weight: f.weight, sponsor: f.sponsor };
  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      <Panel title="Advertising" sub="Ads run on the website and inside the client and administrator dashboards. Every ad is marked Ad.">
        <div className="mt-grid">
          <div className="mt-stat"><b>{totals.live}</b><span>Running now</span></div>
          <div className="mt-stat"><b>{totals.v}</b><span>Views</span></div>
          <div className="mt-stat"><b>{totals.c}</b><span>Clicks</span></div>
          <div className="mt-stat"><b>{totals.r}</b><span>Click rate</span></div>
        </div>
      </Panel>
      <Panel title={edit ? 'Edit this ad' : 'Create an ad'}>
        <form className="mt-form" onSubmit={(e) => void save(e)} noValidate>
          <label className="mt-il">Headline<input className="mt-in" maxLength={90} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
          <label className="mt-il">Message (optional)<textarea className="mt-in" rows={2} maxLength={280} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></label>
          <div className="mt-bar">
            <label className="mt-btn is-ghost mt-small" style={{ cursor: 'pointer' }}><ImagePlus size={16} aria-hidden="true" /> {f.image ? 'Change picture' : 'Add picture'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
            {f.image && <><img src={f.image} alt="" width={56} height={40} style={{ objectFit: 'cover', borderRadius: 8 }} /><button type="button" className="mt-btn is-ghost mt-small" onClick={() => setF({ ...f, image: '' })}>Remove</button></>}
          </div>
          <div className="mt-grid">
            <label className="mt-il">Button text<input className="mt-in" maxLength={24} value={f.cta_label} onChange={(e) => setF({ ...f, cta_label: e.target.value })} /></label>
            <label className="mt-il">Button link<input className="mt-in" maxLength={500} placeholder="https://... or /course" value={f.cta_url} onChange={(e) => setF({ ...f, cta_url: e.target.value })} /></label>
            <label className="mt-il">Sponsor name (optional)<input className="mt-in" maxLength={60} value={f.sponsor} onChange={(e) => setF({ ...f, sponsor: e.target.value })} /></label>
          </div>
          <fieldset className="mt-chips"><legend className="mt-fine">Look</legend>
            {FORMATS.map(([k, l, d]) => <button key={k} type="button" className={'mt-chip' + (f.format === k ? ' is-on' : '')} aria-pressed={f.format === k} title={d} onClick={() => setF({ ...f, format: k })}>{l}</button>)}
          </fieldset>
          <p className="mt-fine">{FORMATS.find(([k]) => k === f.format)?.[2]}</p>
          <fieldset className="mt-chips"><legend className="mt-fine">Where it runs</legend>
            {PLACES.map(([k, l]) => <button key={k} type="button" className={'mt-chip' + (f.places.includes(k) ? ' is-on' : '')} aria-pressed={f.places.includes(k)} onClick={() => flip(k)}>{l}</button>)}
          </fieldset>
          <div className="mt-grid">
            <label className="mt-il">Starts (optional)<input className="mt-in" type="datetime-local" value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} /></label>
            <label className="mt-il">Ends (optional)<input className="mt-in" type="datetime-local" value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} /></label>
            <label className="mt-il">Share of views: {f.weight} of 10<input type="range" min={1} max={10} value={f.weight} onChange={(e) => setF({ ...f, weight: Number(e.target.value) })} /></label>
          </div>
          <div className="mt-bar"><span>Run this ad</span><Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Run this ad" /></div>
          <p className="mt-fine">Preview. The same look is used on the website and in the dashboards.</p>
          <div style={{ pointerEvents: 'none' }}><AdView ad={preview} preview /></div>
          <div className="mt-bar">
            <button type="submit" className="mt-btn is-main" disabled={busy}><Megaphone size={16} aria-hidden="true" /> {busy ? 'Please wait...' : edit ? 'Save changes' : 'Publish ad'}</button>
            {edit && <button type="button" className="mt-btn is-ghost" onClick={() => { setEdit(null); setF(BLANK); }}>Cancel</button>}
          </div>
        </form>
      </Panel>
      <Panel title="Your ads">
        {rows.length === 0 && <p className="mt-fine">No ads yet. Create the first one above.</p>}
        {rows.map((a) => { const s = status(a); return (
          <div key={a.id} className="mt-user">
            <div><strong>{a.title}</strong> <span className={'mt-pill' + (s.live ? '' : ' is-bad')}>{s.t}</span> <span className="mt-pill is-info">{a.format}</span></div>
            <p className="mt-fine">Runs on: {a.places.map((p) => PLACES.find(([k]) => k === p)?.[1] ?? p).join(', ')}{a.starts_at ? ' · from ' + new Date(a.starts_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''}{a.ends_at ? ' · until ' + new Date(a.ends_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</p>
            <p className="mt-fine">Views {a.views} · Clicks {a.clicks} · Click rate {ctr(a)} · Share {a.weight}/10</p>
            <div className="mt-bar">
              <button type="button" className="mt-btn is-ghost mt-small" onClick={() => start(a)}><Pencil size={15} aria-hidden="true" /> Edit</button>
              <button type="button" className="mt-btn is-ghost mt-small" onClick={() => void toggle(a)}>{a.active ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />} {a.active ? 'Pause' : 'Run'}</button>
              <Confirm label="Delete" again="Tap again to delete" danger onYes={() => void del(a.id)} />
            </div>
          </div>
        ); })}
      </Panel>
    </div>
  );
}
// yk-eof
