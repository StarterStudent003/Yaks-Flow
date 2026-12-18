import { useEffect, useMemo, useState } from 'react';
import { AppWindow, Check, ExternalLink, Globe, Loader2, Plus, RefreshCw, Smartphone, Trash2 } from 'lucide-react';
import { Pill } from '../kit';
import { KNOWN, addApps, guessUrl, removeApp, safeHttps, setAppUrl, syncApps, useApps } from './store';
import type { AppItem, SyncState } from './store';
import { canListApps, deviceApps, launch, openSite } from './native';
import type { DeviceApp } from './native';
import './apps.css';

const SYNC_TEXT: Record<SyncState, string> = {
  idle: '',
  ok: 'Saved to your account. The same list shows on every device you sign in on.',
  offline: 'Saved on this phone. It will sync when you are online (open this tab again).',
  'no-table': 'Saved on this phone only. To keep it on all devices, run yaks-supabase-v109.sql once in Supabase.',
  denied: 'Saved on this phone only. Sign in as the administrator with two-factor to sync.',
};

function Tile({ a, icon }: { a: AppItem; icon?: string }) {
  return icon ? <img className="ap-ico" src={icon} alt="" /> : <span className="ap-ico ap-letter" aria-hidden="true">{a.name.slice(0, 1).toUpperCase()}</span>;
}

export default function AppsTab() {
  const { apps, icons } = useApps();
  const [sync, setSync] = useState<SyncState>('idle');
  const [busy, setBusy] = useState<boolean>(false);
  const [list, setList] = useState<DeviceApp[] | null>(null);
  const [picking, setPicking] = useState<boolean>(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [q, setQ] = useState<string>('');
  const [edit, setEdit] = useState<string>('');
  const [url, setUrl] = useState<string>('');
  const [bad, setBad] = useState<string>('');
  const [ask, setAsk] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const native = canListApps();

  useEffect(() => { void syncApps().then(setSync); }, []);

  const importApps = async () => {
    setBusy(true); setNote('');
    const d = await deviceApps();
    setBusy(false);
    if (!d) { setNote('The app list could not be read. Update to the latest Android app (version 1.0.9) and try again.'); return; }
    setList(d.sort((x, y) => x.label.localeCompare(y.label)));
    setSel(new Set(d.filter((x) => guessUrl(x.label) !== '').map((x) => x.package)));
    setPicking(true);
  };
  const shown = useMemo(() => (list ?? []).filter((x) => x.label.toLowerCase().includes(q.trim().toLowerCase())), [list, q]);
  const toggle = (p: string) => setSel((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n; });
  const addSelected = async () => {
    const chosen = (list ?? []).filter((x) => sel.has(x.package));
    const r = await addApps(chosen.map((x) => ({ name: x.label, url: guessUrl(x.label), package: x.package, icon: x.icon })));
    setSync(r === 'idle' ? sync : r); setPicking(false); setQ('');
    setNote(chosen.length + ' app' + (chosen.length === 1 ? '' : 's') + ' added.');
  };
  const addKnown = async (k: { name: string; url: string }) => { const r = await addApps([{ name: k.name, url: k.url, package: '' }]); if (r !== 'idle') setSync(r); };
  const saveUrl = async (id: string) => {
    if (!safeHttps(url)) { setBad('The address must start with https://'); return; }
    setBad(''); setSync(await setAppUrl(id, url)); setEdit(''); setUrl('');
  };
  const open = async (a: AppItem) => {
    if (a.package && (await launch(a.package))) return;
    if (a.url) { await openSite(a.url); return; }
    setNote(a.package ? a.name + ' is not on this device, and it has no website saved. Add its website below.' : 'Add a website for ' + a.name + ' first.');
  };

  return (
    <div className="ap-wrap yk-stack">
      <p className="yk-lead">Bring the apps from your phone into the workstation. Open the app on this phone, or its website anywhere you sign in.</p>
      <div className="yk-bar">
        {native && <button type="button" className="yk-btn" onClick={importApps} disabled={busy}>{busy ? <Loader2 size={17} className="ap-spin" aria-hidden="true" /> : <Smartphone size={17} aria-hidden="true" />} Import my phone apps</button>}
        <button type="button" className="yk-btn ap-ghost" onClick={() => void syncApps().then(setSync)}><RefreshCw size={16} aria-hidden="true" /> Sync</button>
      </div>
      {!native && <div className="ap-note">Reading the apps on a phone works in the Android app. Here you can add websites with one tap below.</div>}
      {note && <div className="ap-note" role="status">{note}</div>}
      {SYNC_TEXT[sync] && <small className="ap-sync">{SYNC_TEXT[sync]}</small>}

      {picking && list && (
        <div className="ap-pick">
          <div className="ap-pick-h">
            <input className="yk-in" placeholder="Search your apps (optional)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your apps" />
            <button type="button" className="yk-btn" onClick={addSelected} disabled={sel.size === 0}><Check size={16} aria-hidden="true" /> Add {sel.size} selected</button>
            <button type="button" className="yk-btn ap-ghost" onClick={() => setPicking(false)}>Cancel</button>
          </div>
          <small className="ap-sync">Banks and trading apps we know are already ticked, with their websites.</small>
          <ul className="ap-pick-list">
            {shown.map((x) => (
              <li key={x.package}>
                <button type="button" className={'ap-row' + (sel.has(x.package) ? ' is-on' : '')} aria-pressed={sel.has(x.package)} onClick={() => toggle(x.package)}>
                  {x.icon ? <img className="ap-ico" src={x.icon} alt="" /> : <span className="ap-ico ap-letter" aria-hidden="true">{x.label.slice(0, 1)}</span>}
                  <span className="ap-name">{x.label}</span>
                  {sel.has(x.package) && <Check size={18} aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {apps.length === 0 && !picking ? (
        <div className="yk-empty pf-empty"><span><AppWindow size={22} aria-hidden="true" /> No apps yet. Tap Import, or add a website below.</span></div>
      ) : (
        <ul className="ap-grid">
          {apps.map((a) => (
            <li key={a.id} className="ap-card">
              <div className="ap-top"><Tile a={a} icon={icons[a.package]} /><span className="ap-name"><strong>{a.name}</strong><small>{a.url ? new URL(a.url).host : 'No website yet'}</small></span></div>
              <div className="ap-acts">
                <button type="button" className="yk-btn" onClick={() => void open(a)}><ExternalLink size={16} aria-hidden="true" /> Open</button>
                {!a.url && edit !== a.id && <button type="button" className="yk-btn ap-ghost" onClick={() => { setEdit(a.id); setUrl('https://'); setBad(''); }}><Globe size={16} aria-hidden="true" /> Website</button>}
                {ask === a.id
                  ? <button type="button" className="yk-btn" onClick={() => { void removeApp(a.id).then(setSync); setAsk(''); }}>Remove</button>
                  : <button type="button" className="yk-iconbtn" aria-label={'Remove ' + a.name} onClick={() => setAsk(a.id)}><Trash2 size={15} aria-hidden="true" /></button>}
              </div>
              {edit === a.id && (
                <div className="ap-edit">
                  <input className="yk-in" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} aria-label={'Website for ' + a.name} />
                  <button type="button" className="yk-btn" onClick={() => void saveUrl(a.id)}>Save</button>
                  {bad && <small className="ap-bad">{bad}</small>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="ap-known">
        <strong>Add a website with one tap</strong>
        <div className="ap-chips">
          {KNOWN.filter((k, i, arr) => arr.findIndex((x) => x.url === k.url) === i && !apps.some((a) => a.url === k.url)).map((k) => (
            <button key={k.url} type="button" className="ap-chip" onClick={() => void addKnown(k)}><Plus size={14} aria-hidden="true" /> {k.name}</button>
          ))}
        </div>
      </div>
      <Pill tone="info">Only the name, website and app name are saved. Never passwords or PINs.</Pill>
    </div>
  );
}
// yk-eof
