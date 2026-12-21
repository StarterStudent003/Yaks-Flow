import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { GROUPS, PRESETS, REGISTRY } from './registry';
import type { Item } from './registry';
import { effective, cleanAll, clean } from './config';
import type { Val, Values } from './config';
import { Maintenance } from './AppConfig';
import { errMsg, fromLocalInput, loadServerValues, saveChanges, toLocalInput } from './admin';
import { NoteBar, Switch } from './ui';
import type { Note } from './ui';

function Control({ it, v, onChange }: { it: Item; v: Val; onChange: (v: Val) => void }) {
  const id = 'c-' + it.k;
  if (it.t === 'bool') return <Switch checked={v === true} onChange={onChange} label={it.label} />;
  if (it.t === 'num') {
    return (
      <div className="mt-num">
        <input type="range" aria-label={it.label} min={it.min} max={it.max} step={it.step} value={Number(v)} onChange={(e) => onChange(Number(e.target.value))} />
        <input id={id} className="mt-in" type="number" aria-label={it.label + ' value'} min={it.min} max={it.max} step={it.step} value={Number(v)}
          onChange={(e) => onChange(clean(it, e.target.value === '' ? it.d : Number(e.target.value)))} />
        <span>{it.unit}</span>
      </div>
    );
  }
  if (it.t === 'color') {
    return (
      <div className="mt-color">
        <input type="color" aria-label={it.label} value={String(v)} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        <input id={id} key={String(v)} className="mt-in" defaultValue={String(v)} maxLength={7} aria-label={it.label + ' hex'}
          onChange={(e) => { const x = e.target.value; if (/^#[0-9a-fA-F]{6}$/.test(x)) onChange(x.toUpperCase()); }} />
      </div>
    );
  }
  if (it.t === 'sel') {
    return (
      <select id={id} className="mt-in" aria-label={it.label} value={String(v)} onChange={(e) => onChange(e.target.value)}>
        {(it.opts ?? []).map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    );
  }
  if (it.k === 'maintenance.until') {
    return <input id={id} className="mt-in" type="datetime-local" aria-label={it.label} value={toLocalInput(String(v))} onChange={(e) => onChange(fromLocalInput(e.target.value))} />;
  }
  if (it.t === 'long') return <textarea id={id} className="mt-in" aria-label={it.label} rows={3} maxLength={it.len} value={String(v)} onChange={(e) => onChange(e.target.value)} />;
  return <input id={id} className="mt-in" aria-label={it.label} maxLength={it.len} value={String(v)} onChange={(e) => onChange(e.target.value)} />;
}

function LoginPreview({ v }: { v: Values }) {
  const w = Number(v['login.width']);
  const scale = Math.min(1, 310 / w);
  const fam: Record<string, string> = { serif: 'Georgia,serif', sans: 'system-ui,sans-serif', mono: 'ui-monospace,monospace', default: 'Georgia,serif' };
  const pad = Number(v['login.pad']);
  return (
    <div className="mt-lp" style={{ background: String(v['c.bg']), ['--dim' as string]: Number(v['login.bg_dim']) / 100 }}>
      <div className="mt-lp-card" style={{
        width: w, zoom: scale, padding: pad + 'px ' + Math.round(pad * 0.9) + 'px', borderRadius: Number(v['login.radius']), minHeight: Number(v['login.min_height']) || undefined,
        background: `color-mix(in srgb, ${String(v['login.card_bg'])} ${Number(v['login.opacity'])}%, transparent)`,
        border: '1.5px solid ' + String(v['login.border']), gap: Number(v['login.gap']),
      }}>
        {v['login.show_logo'] === true && <img src="/yaks-logo-sm.png" alt="" style={{ width: 64 * Number(v['login.logo_scale']) / 100 }} />}
        {v['login.show_title'] === true && <b style={{ fontSize: Number(v['login.title_size']), color: String(v['login.title_color']), fontFamily: fam[String(v['login.title_font'])] }}>{String(v['login.title'])}</b>}
        {v['login.show_subtitle'] === true && String(v['login.subtitle']) && <small style={{ fontSize: Number(v['login.sub_size']), color: String(v['login.sub_color']) }}>{String(v['login.subtitle'])}</small>}
        <label style={{ color: String(v['login.label_color']) }}>{String(v['login.email_label'])}</label>
        <div className="mt-lp-in" style={{ height: Number(v['login.input_height']), borderRadius: Number(v['login.input_radius']), background: String(v['login.input_bg']) }}>admin@yaks.com</div>
        <label style={{ color: String(v['login.label_color']) }}>{String(v['login.password_label'])}</label>
        <div className="mt-lp-in" style={{ height: Number(v['login.input_height']), borderRadius: Number(v['login.input_radius']), background: String(v['login.input_bg']) }}>••••••••</div>
        <div className="mt-lp-row">
          {v['login.show_remember'] === true && <span>{String(v['login.remember_label'])}</span>}
          {v['login.show_forgot'] === true && <span style={{ color: String(v['login.link_color']) }}>{String(v['login.forgot_label'])}</span>}
        </div>
        <div className="mt-lp-btn" style={{ height: Number(v['login.button_height']), borderRadius: Number(v['login.button_radius']), background: String(v['login.button_color']) }}>{String(v['login.button_text'])}</div>
        {v['login.show_footer'] === true && <small className="mt-lp-foot">{String(v['login.footer']) || '© Yaks Trading Flow'}</small>}
      </div>
    </div>
  );
}

export default function SettingsTab({ onChanged }: { onChanged: () => void }) {
  const [server, setServer] = useState<Values | null>(null);
  const [draft, setDraft] = useState<Values>({});
  const [group, setGroup] = useState('access');
  const [q, setQ] = useState('');
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState(false);
  const [preview, setPreview] = useState(false);
  const [json, setJson] = useState('');

  useEffect(() => {
    let live = true;
    loadServerValues().then((v) => { if (live) { setServer(v); setDraft(effective(v)); } })
      .catch((e) => { if (live) setNote({ kind: 'err', text: errMsg(e) + ' Run yaks-supabase-v120.sql first if you have not.' }); });
    return () => { live = false; };
  }, []);

  const base = useMemo(() => effective(server ?? {}), [server]);
  const changed = useMemo(() => REGISTRY.filter((i) => draft[i.k] !== undefined && draft[i.k] !== base[i.k]), [draft, base]);
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const i of changed) m[i.g] = (m[i.g] ?? 0) + 1;
    return m;
  }, [changed]);

  const set = (k: string, v: Val) => { setDraft((d) => ({ ...d, [k]: v })); setArmed(false); };
  const items = REGISTRY.filter((i) => {
    const s = q.trim().toLowerCase();
    if (s) return (i.label + ' ' + i.k + ' ' + (i.hint ?? '')).toLowerCase().includes(s);
    return i.g === group;
  });
  const closing = changed.some((i) => i.k === 'maintenance.on' && draft[i.k] === true);

  const save = async () => {
    if (closing && !armed) { setArmed(true); return; }
    setBusy(true); setNote(null);
    try {
      const diff: Record<string, Val> = {};
      for (const i of changed) diff[i.k] = draft[i.k] as Val;
      await saveChanges(diff);
      const fresh = await loadServerValues();
      setServer(fresh); setDraft(effective(fresh)); setArmed(false);
      setNote({ kind: 'ok', text: 'Saved. Phones pick it up within about 90 seconds, or when the app is opened.' });
      onChanged();
    } catch (e) {
      setNote({ kind: 'err', text: errMsg(e) });
    } finally { setBusy(false); }
  };

  const applyPreset = (vals: Record<string, Val>) => {
    setDraft((d) => ({ ...d, ...vals })); setArmed(false);
    setNote({ kind: 'ok', text: 'Preset loaded. Review it, then press Save.' });
  };

  if (!server && !note) return <p className="mt-fine">Loading settings…</p>;
  return (
    <div className="mt-stack">
      <NoteBar note={note} />
      <div className="mt-presets" aria-label="Presets">
        {PRESETS.map((p) => <button key={p.id} type="button" className="mt-chip" title={p.note} onClick={() => applyPreset(p.id === 'standard' ? Object.fromEntries(REGISTRY.filter((i) => i.g !== 'access' && i.g !== 'modules').map((i) => [i.k, i.d])) : p.values)}>{p.label}</button>)}
      </div>
      <input className="mt-in" type="search" placeholder={'Search ' + REGISTRY.length + ' controls'} value={q} aria-label="Search settings" onChange={(e) => setQ(e.target.value)} />
      {!q && (
        <div className="mt-chips" role="tablist" aria-label="Setting groups">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" role="tab" aria-selected={group === g.id} className={'mt-chip' + (group === g.id ? ' is-on' : '')} onClick={() => setGroup(g.id)}>
              {g.label}{counts[g.id] ? <b>{counts[g.id]}</b> : null}
            </button>
          ))}
        </div>
      )}
      {!q && <p className="mt-fine">{GROUPS.find((g) => g.id === group)?.blurb}</p>}
      {!q && group === 'login' && <LoginPreview v={draft} />}
      {!q && (group === 'access' || group === 'notices') && (
        <button type="button" className="mt-btn is-ghost" onClick={() => setPreview(true)}>Preview the maintenance screen</button>
      )}
      <div className="mt-list">
        {items.map((it) => {
          const v = (draft[it.k] ?? it.d) as Val;
          const dirty = v !== base[it.k];
          return (
            <div key={it.k} className={'mt-item' + (it.t === 'bool' ? ' is-row' : '')}>
              <div className="mt-il">
                <label htmlFor={'c-' + it.k}>{it.label}{it.server && <em title="Also enforced by the database">server</em>}{dirty && <i className="mt-dot" aria-label="Changed" />}</label>
                {it.hint && <small>{it.hint}</small>}
              </div>
              <div className="mt-ic">
                <Control it={it} v={v} onChange={(x) => set(it.k, x)} />
                {v !== it.d && <button type="button" className="mt-reset" aria-label={'Reset ' + it.label} onClick={() => set(it.k, it.d)}><RotateCcw size={15} /></button>}
              </div>
            </div>
          );
        })}
        {items.length === 0 && <p className="mt-fine">Nothing matches.</p>}
      </div>

      <details className="mt-tool">
        <summary>Export or import all settings</summary>
        <p className="mt-fine">Export copies the changed settings as text. To import, paste text here and press Load; nothing is saved until you press Save.</p>
        <textarea className="mt-in" rows={5} aria-label="Settings text" value={json} onChange={(e) => setJson(e.target.value)} />
        <div className="mt-bar">
          <button type="button" className="mt-btn is-ghost" onClick={() => setJson(JSON.stringify(Object.fromEntries(changed.length || server ? REGISTRY.filter((i) => draft[i.k] !== i.d).map((i) => [i.k, draft[i.k]]) : []), null, 2))}>Export</button>
          <button type="button" className="mt-btn is-ghost" onClick={() => {
            try {
              const loaded = cleanAll(JSON.parse(json));
              setDraft({ ...effective({}), ...loaded }); setArmed(false);
              setNote({ kind: 'ok', text: 'Loaded ' + Object.keys(loaded).length + ' settings. Press Save to keep them.' });
            } catch { setNote({ kind: 'err', text: 'That text is not valid settings.' }); }
          }}>Load</button>
        </div>
      </details>

      {changed.length > 0 && (
        <div className="mt-save" role="region" aria-label="Unsaved changes">
          <span>{changed.length} unsaved</span>
          <button type="button" className="mt-btn is-ghost" disabled={busy} onClick={() => { setDraft(effective(server ?? {})); setArmed(false); }}>Discard</button>
          <button type="button" className={'mt-btn ' + (armed ? 'is-danger' : 'is-main')} disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : armed ? 'Tap again: close the app for everyone' : closing ? 'Save and close the app' : 'Save'}
          </button>
        </div>
      )}
      {preview && (
        <div className="mt-over" role="dialog" aria-label="Maintenance screen preview">
          <Maintenance cfg={draft} now={Date.now()} />
          <button type="button" className="mt-btn is-main mt-over-x" onClick={() => setPreview(false)}>Close preview</button>
        </div>
      )}
    </div>
  );
}
// yk-eof
