import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Landmark, Maximize2, Minimize2, Plus, RotateCw, Trash2, Wallet } from 'lucide-react';
import { Field, Pill } from '../kit';
import { deleteBroker, newBroker, safeUrl, saveBroker, usePerfecta } from './store';
import type { AccountType, Broker, BrokerKind } from './types';

type Target = 'terminal' | 'cashier';

function BrokerFrame({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const [full, setFull] = useState<boolean>(false);
  const [tick, setTick] = useState<number>(0);
  const [slow, setSlow] = useState<boolean>(false);
  const loaded = useRef<boolean>(false);

  useEffect(() => {
    loaded.current = false; setSlow(false);
    const t = window.setTimeout(() => { if (!loaded.current) setSlow(true); }, 10000);
    return () => window.clearTimeout(t);
  }, [url, tick]);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [full]);

  const popup = () => { window.open(url, 'yaks-broker', 'popup=yes,width=1100,height=760,noopener,noreferrer'); };
  let host = '';
  try { host = new URL(url).host; } catch { /* ignore */ }

  return (
    <div className={'pf-frame' + (full ? ' is-full' : '')}>
      <div className="pf-frame-bar">
        <strong>{title}</strong><small>{host}</small>
        <span className="yk-grow" />
        <button type="button" className="yk-iconbtn" onClick={() => setTick((n) => n + 1)} aria-label="Reload"><RotateCw size={17} aria-hidden="true" /></button>
        <button type="button" className="yk-iconbtn" onClick={popup} aria-label="Open in a separate window"><ExternalLink size={17} aria-hidden="true" /></button>
        <button type="button" className="yk-iconbtn" onClick={() => setFull(!full)} aria-label={full ? 'Exit full screen' : 'Full screen'}>
          {full ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}
        </button>
        <button type="button" className="yk-ghost" onClick={onClose}>Close</button>
      </div>
      <iframe key={url + tick} title={title} src={url} className="pf-iframe"
        sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads"
        allow="clipboard-write; fullscreen" referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => { loaded.current = true; setSlow(false); }} />
      {slow && (
        <p className="pf-frame-note" role="status">
          Not showing? Many brokers refuse to appear inside other sites for security. Use the window button above (top right) to open it separately.
        </p>
      )}
    </div>
  );
}

function BrokerForm({ initial, onDone }: { initial: Broker; onDone: () => void }) {
  const [b, setB] = useState<Broker>(initial);
  const [err, setErr] = useState<string>('');
  const set = (p: Partial<Broker>) => setB({ ...b, ...p });
  const save = () => {
    if (b.name.trim() === '') { setErr('Give the broker a name.'); return; }
    const t = safeUrl(b.terminalUrl);
    if (b.terminalUrl.trim() !== '' && !t) { setErr('The terminal link must start with https://'); return; }
    const c = safeUrl(b.cashierUrl);
    if (b.cashierUrl.trim() !== '' && !c) { setErr('The deposit link must start with https://'); return; }
    if (!t && !c) { setErr('Add a terminal link or a deposit link.'); return; }
    saveBroker({ ...b, name: b.name.trim(), terminalUrl: t ?? '', cashierUrl: c ?? '', account: b.account.trim().slice(0, 40), note: b.note.slice(0, 200) });
    onDone();
  };
  return (
    <div className="pf-form">
      <div className="yk-grid2">
        <Field label="Name"><input className="yk-in" value={b.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Type">
          <select className="yk-in" value={b.kind} onChange={(e) => set({ kind: e.target.value as BrokerKind })}>
            <option value="mt5">MetaTrader 5</option><option value="exness">Exness</option><option value="custom">Other broker</option>
          </select>
        </Field>
        <Field label="Terminal link" hint="Your broker's web terminal address."><input className="yk-in" inputMode="url" value={b.terminalUrl} placeholder="https://" onChange={(e) => set({ terminalUrl: e.target.value })} /></Field>
        <Field label="Deposit page link" hint="Your broker's own cashier page."><input className="yk-in" inputMode="url" value={b.cashierUrl} placeholder="https://" onChange={(e) => set({ cashierUrl: e.target.value })} /></Field>
        <Field label="Account label" hint="Name or number, for your reference only."><input className="yk-in" value={b.account} maxLength={40} onChange={(e) => set({ account: e.target.value })} /></Field>
        <Field label="Account type">
          <select className="yk-in" value={b.type} onChange={(e) => set({ type: e.target.value as AccountType })}>
            <option value="live">Live</option><option value="demo">Demo</option><option value="prop">Prop firm</option>
          </select>
        </Field>
      </div>
      <p className="yk-fhint">Never type a password here. You sign in on the broker's own page.</p>
      {err && <p className="yk-errmsg" role="alert">{err}</p>}
      <div className="yk-actions">
        <button type="button" className="yk-btn" onClick={save}>Save broker</button>
        <button type="button" className="yk-ghost" onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

export default function BrokersTab() {
  const { brokers } = usePerfecta();
  const [sel, setSel] = useState<string>('');
  const [frame, setFrame] = useState<{ url: string; title: string } | null>(null);
  const [edit, setEdit] = useState<Broker | null>(null);
  const [ask, setAsk] = useState<boolean>(false);
  const [pay, setPay] = useState<boolean>(false);
  const cur = brokers.find((b) => b.id === sel) ?? brokers[0] ?? null;

  const open = (t: Target) => {
    if (!cur) return;
    const url = t === 'terminal' ? cur.terminalUrl : cur.cashierUrl;
    if (!url) return;
    setFrame({ url, title: cur.name + (t === 'cashier' ? ' · Deposit' : ' · Terminal') });
    setPay(false);
  };

  return (
    <>
      <div className="pf-brokers">
        {brokers.map((b) => (
          <button key={b.id} type="button" className={'pf-broker' + (cur?.id === b.id ? ' is-on' : '')} aria-pressed={cur?.id === b.id}
            onClick={() => { setSel(b.id); setFrame(null); setEdit(null); setAsk(false); setPay(false); }}>
            <Landmark size={20} aria-hidden="true" />
            <span className="pf-item-txt"><strong>{b.name}</strong><small>{b.account || 'No account label'}</small></span>
            <Pill tone={b.type === 'live' ? 'bad' : b.type === 'prop' ? 'info' : 'ok'}>{b.type === 'live' ? 'Live' : b.type === 'prop' ? 'Prop' : 'Demo'}</Pill>
          </button>
        ))}
        <button type="button" className="pf-broker is-add" onClick={() => { setEdit(newBroker()); setFrame(null); }}><Plus size={20} aria-hidden="true" /> Add broker</button>
      </div>

      {edit && <BrokerForm key={edit.id} initial={edit} onDone={() => setEdit(null)} />}

      {!edit && cur && (
        <section className="pf-bcard">
          <div className="yk-actions">
            <button type="button" className="yk-btn" disabled={!cur.terminalUrl} onClick={() => open('terminal')}>Open terminal</button>
            <button type="button" className="yk-ghost" disabled={!cur.cashierUrl} onClick={() => setPay(true)}><Wallet size={16} aria-hidden="true" /> Deposit</button>
            <span className="yk-grow" />
            <button type="button" className="yk-ghost" onClick={() => setEdit(cur)}>Edit</button>
            {ask ? (
              <button type="button" className="yk-btn" onClick={() => { deleteBroker(cur.id); setAsk(false); setFrame(null); }}>Yes, remove</button>
            ) : (
              <button type="button" className="yk-ghost is-danger" onClick={() => setAsk(true)} aria-label="Remove broker"><Trash2 size={16} aria-hidden="true" /></button>
            )}
          </div>
          {cur.note && <p className="yk-fhint">{cur.note}</p>}
          {pay && (
            <div className="pf-pay" role="alertdialog" aria-label="Deposit notice">
              <p><strong>Deposits happen on your broker's own page.</strong> Yaks does not handle payments and never sees or stores your card, bank or login details.</p>
              <div className="yk-actions">
                <button type="button" className="yk-btn" onClick={() => open('cashier')}>Continue to deposit page</button>
                <button type="button" className="yk-ghost" onClick={() => setPay(false)}>Cancel</button>
              </div>
            </div>
          )}
          {frame ? <BrokerFrame url={frame.url} title={frame.title} onClose={() => setFrame(null)} />
            : <div className="yk-empty"><span>Choose Open terminal to trade from here.<br /><small>You sign in on the broker's page. Yaks never sees your password.</small></span></div>}
        </section>
      )}
    </>
  );
}
// yk-eof
