/** Owner controls for the public website: pages and sections, legal pages, cookie question, and design. */
import ProgressRing from './ProgressRing';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Confirm, NoteBar, Panel, Switch } from './ui';
import type { Note } from './ui';
import { DEFAULT_COOKIES, DEFAULT_LOOK, DEFAULT_SECTIONS, FONTS, KEYS, PAGES, PARTS, cleanCookies, cleanLegal, cleanLook, cleanSections, toManaged } from '../site/manage';
import type { Cookies, Look, Managed, Sections } from '../site/manage';
import { LEGAL_KINDS, LEGAL_TITLE, legalDoc } from '../site/legal';
import type { LegalDoc, LegalKind } from '../site/legal';

export type ManageView = 'pages' | 'legal' | 'cookies' | 'look' | 'history';
type Say = (n: Note) => void;

async function save(key: string, value: unknown, say: Say): Promise<boolean> {
  if (JSON.stringify(value).length > 18000) { say({ kind: 'err', text: 'This is too long to save. Shorten it a little.' }); return false; }
  const { error } = await supabase.from('site_config').upsert({ key, value });
  if (error) { say({ kind: 'err', text: 'Not saved: ' + error.message }); return false; }
  try { localStorage.removeItem('yk.site.manage.v1'); } catch { /* none */ }
  say({ kind: 'ok', text: 'Saved. Visitors see it on their next load.' });
  return true;
}

function Text({ label, value, set, rows, max }: { label: string; value: string; set: (v: string) => void; rows?: number; max: number }) {
  return <label>{label}{rows
    ? <textarea className="mt-in" rows={rows} maxLength={max} value={value} onChange={(e) => set(e.target.value)} />
    : <input className="mt-in" maxLength={max} value={value} onChange={(e) => set(e.target.value)} />}</label>;
}
const Sw = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => <div className="ws-sw"><span>{label}</span><Switch checked={on} onChange={set} label={label} /></div>;

function Pages({ start, say, photo }: { start: Sections; say: Say; photo: (value: string, label: string, set: (u: string) => void) => React.ReactNode }) {
  const [s, set] = useState(start);
  const at = (list: string[], i: number, v: string): string[] => list.map((x, j) => (j === i ? v : x));
  return (
    <div className="mt-stack">
      <Panel title="Pages" sub="Switch a page off to remove it from the menu and the website.">
        <div className="mt-form">{PAGES.map(([k, label]) => <Sw key={k} label={label} on={s.pages[k] !== false} set={(v) => set({ ...s, pages: { ...s.pages, [k]: v } })} />)}</div>
      </Panel>
      <Panel title="Homepage sections"><div className="mt-form">{PARTS.map(([k, label]) => <Sw key={k} label={label} on={s.parts[k] !== false} set={(v) => set({ ...s, parts: { ...s.parts, [k]: v } })} />)}</div></Panel>
      <Panel title="Top photos and words" sub="An empty photo uses the one that came with the website.">
        <div className="mt-form">
          {[0, 1, 2].map((i) => <div key={i} className="mt-form">{photo(s.photos[i], 'photo ' + (i + 1), (u) => set((o) => ({ ...o, photos: at(o.photos, i, u) })))}<Text label={'Words on photo ' + (i + 1)} max={120} value={s.why[i]} set={(v) => set({ ...s, why: at(s.why, i, v) })} /></div>)}
          <label>Each photo stays {s.heroSecs} seconds<input type="range" min={3} max={20} step={1} value={s.heroSecs} onChange={(e) => set({ ...s, heroSecs: Number(e.target.value) })} /></label>
          <Text label="Line under the name" max={60} value={s.teamLine} set={(v) => set({ ...s, teamLine: v })} />
          <Text label="Footer invitation" max={80} value={s.cta} set={(v) => set({ ...s, cta: v })} />
          <Text label="Footer sentence" max={160} value={s.footLine} set={(v) => set({ ...s, footLine: v })} />
        </div>
      </Panel>
      <Panel title="Floating WhatsApp button" sub="The small green button. It leaves when nobody touches it and returns when a visitor reaches the end of a page.">
        <div className="mt-form">
          <Text label="WhatsApp number (07074383791 or 2347074383791)" max={20} value={s.waNumber} set={(v) => set({ ...s, waNumber: v })} />
          <Text label="First message (optional)" max={200} value={s.waText} set={(v) => set({ ...s, waText: v })} />
          <label>Leaves after {s.waHide === 0 ? 'never' : s.waHide + ' seconds'}<input type="range" min={0} max={60} step={5} value={s.waHide} onChange={(e) => set({ ...s, waHide: Number(e.target.value) })} /></label>
          <p className="mt-fine">Turn the button off completely under Homepage sections. Social links are in Content.</p>
        </div>
      </Panel>
      <Panel title="Tips, questions and code of conduct" sub="One item on each line. Leave a box empty to keep the built in text.">
        <div className="mt-form">
          <Text label="Trading tips" rows={5} max={1500} value={s.tips} set={(v) => set({ ...s, tips: v })} />
          <Text label="Homepage questions, written as: question | answer" rows={5} max={6000} value={s.faq} set={(v) => set({ ...s, faq: v })} />
          <Text label="Code of conduct, written as: title | sentence" rows={5} max={3000} value={s.rules} set={(v) => set({ ...s, rules: v })} />
        </div>
      </Panel>
      <div className="mt-bar ws-save"><button type="button" className="mt-btn" onClick={() => void save('sections', cleanSections(s), say)}>Save pages and sections</button></div>
    </div>
  );
}

const toText = (d: LegalDoc): string => d.sections.map((s) => '## ' + s.h + '\n' + s.p.join('\n\n')).join('\n\n');
const toSections = (t: string): LegalDoc['sections'] => ('\n' + t).split('\n## ').slice(1).map((part) => {
  const [h, ...rest] = part.split('\n');
  return { h: h.trim(), p: rest.join('\n').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean) };
}).filter((s) => s.h && s.p.length);

function LegalEditor({ kind, saved, brand, email, say }: { kind: LegalKind; saved: LegalDoc | undefined; brand: string; email: string; say: Say }) {
  const first = saved ?? legalDoc(kind, brand, email);
  const [title, setTitle] = useState(first.title);
  const [intro, setIntro] = useState(first.intro);
  const [body, setBody] = useState(() => toText(first));
  const publish = (): void => {
    const doc = cleanLegal({ title, intro, sections: toSections(body), updated: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) });
    if (!doc) { say({ kind: 'err', text: 'Add a title and at least one heading that starts with ## and has text under it.' }); return; }
    void save('legal.' + kind, doc, say);
  };
  const restore = async (): Promise<void> => {
    const { error } = await supabase.from('site_config').delete().eq('key', 'legal.' + kind);
    if (error) { say({ kind: 'err', text: 'Not restored: ' + error.message }); return; }
    const d = legalDoc(kind, brand, email);
    setTitle(d.title); setIntro(d.intro); setBody(toText(d));
    say({ kind: 'ok', text: 'The built in text is back.' });
  };
  return (
    <Panel title={LEGAL_TITLE[kind]} sub="Start each heading with ## on its own line. Leave a blank line between paragraphs.">
      <div className="mt-form">
        <Text label="Title" max={80} value={title} set={setTitle} />
        <Text label="Opening sentence" rows={3} max={600} value={intro} set={setIntro} />
        <Text label="Text" rows={18} max={12000} value={body} set={setBody} />
        <div className="mt-bar"><button type="button" className="mt-btn" onClick={publish}>Publish</button><Confirm label="Restore built in text" again="Tap again to restore" onYes={() => void restore()} /></div>
      </div>
    </Panel>
  );
}

interface Seen { visitor: string; choice: string; version: number; updated_at: string }
function Records() {
  const [d, setD] = useState<{ yes: number; no: number; rows: Seen[] } | 'loading' | 'missing'>('loading');
  const load = useCallback(async () => {
    const count = (c: string) => supabase.from('site_consents').select('visitor', { count: 'exact', head: true }).eq('choice', c);
    const [y, n, r] = await Promise.all([count('accepted'), count('rejected'), supabase.from('site_consents').select('visitor,choice,version,updated_at').order('updated_at', { ascending: false }).limit(30)]);
    if (y.error || n.error || r.error) { setD('missing'); return; }
    setD({ yes: y.count ?? 0, no: n.count ?? 0, rows: (r.data ?? []) as Seen[] });
  }, []);
  useEffect(() => { void load(); }, [load]);
  const clear = async (): Promise<void> => { await supabase.from('site_consents').delete().gte('version', 1); void load(); };
  return (
    <Panel title="Accepted and rejected" sub="One record for each browser that answered. No names or addresses are stored.">
      {d === 'loading' && <ProgressRing label="Loading" />}
      {d === 'missing' && <p className="mt-fine">No records table yet. Run yaks-supabase-consent.sql once in the Supabase SQL Editor, then open this screen again.</p>}
      {typeof d === 'object' && (
        <>
          <div className="ws-counts"><div><b>{d.yes}</b><span>Accepted</span></div><div><b>{d.no}</b><span>Rejected</span></div></div>
          {d.rows.map((r) => <div key={r.visitor} className="mt-user"><div><strong>Visitor {r.visitor.slice(0, 8)}</strong> <span className={'mt-pill' + (r.choice === 'rejected' ? ' is-bad' : '')}>{r.choice}</span></div><p className="mt-fine">{new Date(r.updated_at).toLocaleString('en-GB')} · notice version {r.version}</p></div>)}
          <div className="mt-bar"><button type="button" className="mt-btn is-ghost" onClick={() => void load()}>Refresh</button><Confirm label="Clear all records" again="Tap again to clear" danger onYes={() => void clear()} /></div>
        </>
      )}
    </Panel>
  );
}

interface Old { id: number; key: string; value: unknown; saved_at: string }
const NAMES: Record<string, string> = { site: 'Website details', sections: 'Pages and sections', look: 'Design', cookies: 'Cookie question' };
function History({ say }: { say: Say }) {
  const [rows, setRows] = useState<Old[] | 'loading' | 'missing'>('loading');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('site_config_history').select('id,key,value,saved_at').order('saved_at', { ascending: false }).limit(30);
    if (error) { setRows('missing'); return; }
    setRows((data ?? []) as Old[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const back = async (r: Old): Promise<void> => {
    const { error } = await supabase.from('site_config').upsert({ key: r.key, value: r.value });
    if (error) { say({ kind: 'err', text: 'Not restored: ' + error.message }); return; }
    try { localStorage.removeItem('yk.site.manage.v1'); localStorage.removeItem('yk.site.cfg.v1'); } catch { /* none */ }
    say({ kind: 'ok', text: 'The older version is live again.' }); void load();
  };
  return (
    <Panel title="Earlier versions" sub="Every time you save, the version before it is kept here. Restore one to put it back.">
      {rows === 'loading' && <ProgressRing label="Loading" />}
      {rows === 'missing' && <p className="mt-fine">No history table yet. Run yaks-supabase-site.sql once in the Supabase SQL Editor, then open this screen again.</p>}
      {Array.isArray(rows) && rows.length === 0 && <p className="mt-fine">Nothing saved yet. Older versions appear after your next save.</p>}
      {Array.isArray(rows) && rows.map((r) => (
        <div key={r.id} className="mt-user"><div><strong>{NAMES[r.key] ?? r.key}</strong></div><p className="mt-fine">{new Date(r.saved_at).toLocaleString('en-GB')}</p>
          <div className="mt-bar"><Confirm label="Restore" again="Tap again to restore" onYes={() => void back(r)} /></div></div>
      ))}
    </Panel>
  );
}

function CookieEditor({ start, say }: { start: Cookies; say: Say }) {
  const [c, set] = useState(start);
  const publish = async (next: Cookies): Promise<void> => { const x = cleanCookies(next); if (await save('cookies', x, say)) set(x); };
  return (
    <div className="mt-stack">
      <Records />
      <Panel title="Cookie question" sub={'Notice version ' + c.version}>
        <div className="mt-form">
          <Sw label="Ask visitors" on={c.on} set={(v) => set({ ...c, on: v })} />
          <Sw label="Record their answers" on={c.record} set={(v) => set({ ...c, record: v })} />
          <Text label="Heading" max={80} value={c.title} set={(v) => set({ ...c, title: v })} />
          <Text label="Message" rows={5} max={600} value={c.text} set={(v) => set({ ...c, text: v })} />
          <Text label="Accept button" max={30} value={c.accept} set={(v) => set({ ...c, accept: v })} />
          <Text label="Reject button" max={30} value={c.reject} set={(v) => set({ ...c, reject: v })} />
          <div className="mt-bar"><button type="button" className="mt-btn" onClick={() => void publish(c)}>Save</button><Confirm label="Save and ask everyone again" again="Tap again to ask again" onYes={() => void publish({ ...c, version: c.version + 1 })} /></div>
          <button type="button" className="mt-btn is-ghost" onClick={() => set({ ...DEFAULT_COOKIES, version: c.version })}>Fill in the built in wording</button>
        </div>
      </Panel>
    </div>
  );
}

function LookEditor({ start, say }: { start: Look; say: Say }) {
  const [l, set] = useState(start);
  const publish = async (next: Look): Promise<void> => { const x = cleanLook(next); if (await save('look', x, say)) set(x); };
  return (
    <Panel title="Design" sub="Changes the public website only. The app and this console are not affected.">
      <div className="mt-form">
        <label>Accent colour<input className="mt-in" type="color" value={l.accent} onChange={(e) => set({ ...l, accent: e.target.value })} /></label>
        <label>Text size: {Math.round(l.scale * 100)}%<input type="range" min={0.9} max={1.25} step={0.05} value={l.scale} onChange={(e) => set({ ...l, scale: Number(e.target.value) })} /></label>
        <label>Heading font<select className="mt-in" value={l.font} onChange={(e) => set({ ...l, font: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label>
        <Sw label="Animations" on={l.motion} set={(v) => set({ ...l, motion: v })} />
        <Text label="Extra CSS (advanced)" rows={10} max={8000} value={l.css} set={(v) => set({ ...l, css: v })} />
        <p className="mt-fine">Website class names start with .st. If something looks wrong, press Reset design.</p>
        <div className="mt-bar"><button type="button" className="mt-btn" onClick={() => void publish(l)}>Publish design</button><Confirm label="Reset design" again="Tap again to reset" danger onYes={() => void publish(DEFAULT_LOOK)} /></div>
      </div>
    </Panel>
  );
}

export default function SiteManage({ view, brand, email, photo }: { view: ManageView; brand: string; email: string; photo: (value: string, label: string, set: (u: string) => void, onErr: (m: string) => void) => React.ReactNode }) {
  const [m, setM] = useState<Managed | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [kind, setKind] = useState<LegalKind>('privacy');
  useEffect(() => {
    let on = true;
    setM(null); setNote(null);
    void (async () => {
      const { data, error } = await supabase.from('site_config').select('key,value').in('key', KEYS);
      if (!on) return;
      if (error) { setNote({ kind: 'err', text: 'Could not load the website settings: ' + error.message }); return; }
      setM(toManaged((data ?? []) as { key: string; value: unknown }[]));
    })();
    return () => { on = false; };
  }, [view, kind]);
  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      {!m && !note && view !== 'history' && <ProgressRing label="Loading" />}
      {m && view === 'pages' && <Pages start={m.sections ?? DEFAULT_SECTIONS} say={setNote} photo={(v, l, s) => photo(v, l, s, (t) => setNote({ kind: 'err', text: t }))} />}
      {view === 'legal' && <label>Page<select className="mt-in" value={kind} onChange={(e) => setKind(e.target.value as LegalKind)}>{LEGAL_KINDS.map((k) => <option key={k} value={k}>{LEGAL_TITLE[k]}</option>)}</select></label>}
      {m && view === 'legal' && <LegalEditor key={kind} kind={kind} saved={m.legal[kind]} brand={brand} email={email} say={setNote} />}
      {m && view === 'cookies' && <CookieEditor start={m.cookies} say={setNote} />}
      {view === 'history' && <History say={setNote} />}
      {m && view === 'look' && <LookEditor start={m.look} say={setNote} />}
    </div>
  );
}
// yk-eof
