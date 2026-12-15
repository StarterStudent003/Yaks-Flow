import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Landmark, Maximize2, Minimize2, Plug, Plus, RotateCw, Trash2, Wallet } from 'lucide-react';
import { Field, Pill } from '../kit';
import './perfecta-connect.css';
import { deleteBroker, newBroker, safeUrl, saveBroker, usePerfecta } from './store';
import type { AccountType, Broker, BrokerKind } from './types';

type Target = 'terminal' | 'cashier';

interface Preset { kind: BrokerKind; name: string; terminalUrl: string; cashierUrl: string; steps: string; }
const PRESETS: Preset[] = [
  { kind: 'mt5', name: 'MetaTrader 5', terminalUrl: 'https://web.metatrader.app/', cashierUrl: '',
    steps: 'In the box that opens, search for your broker’s server name, then enter your account number and password.' },
  { kind: 'exness', name: 'Exness', terminalUrl: 'https://my.exness.com/', cashierUrl: 'https://my.exness.com/',
    steps: 'Sign in with your Exness email and password. Open your terminal or Deposit from your Personal Area.' },
];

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
          Not showing? Some brokers refuse to appear inside other sites for security. Use the window button above to open it in its own window.
        </p>
      )}
    </div>
  );
}

function AccountForm({ initial, onDone }: { initial: Broker; onDone: () => void }) {
  const isNew = initial.name === '';
  const startPreset = PRESETS.find((p) => p.kind === initial.kind) ?? PRESETS[0];
  const [kind, setKind] = useState<BrokerKind>(initial.kind === 'custom' && !isNew ? 'custom' : startPreset.kind);
  const [account, setAccount] = useState<string>(initial.account);
  const [type, setType] = useState<AccountType>(initial.type);
  const [name, setName] = useState<string>(initial.name);
  const [terminalUrl, setTerminalUrl] = useState<string>(initial.terminalUrl);
  const [cashierUrl, setCashierUrl] = useState<string>(initial.cashierUrl);
  const [adv, setAdv] = useState<boolean>(initial.kind === 'custom' && !isNew);
  const [err, setErr] = useState<string>('');

  const pick = (k: BrokerKind) => {
    setKind(k);
    const p = PRESETS.find((x) => x.kind === k);
    if (p) { setTerminalUrl(p.terminalUrl); setCashierUrl(p.cashierUrl); setName(p.name); }
    else { setAdv(true); setTerminalUrl(''); setCashierUrl(''); setName(''); }
  };
  useEffect(() => { if (isNew && !name) pick(startPreset.kind); /* first open selects the first platform */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = () => {
    if (name.trim() === '') { setErr('Give the account a name.'); return; }
    const t = safeUrl(terminalUrl);
    const c = safeUrl(cashierUrl);
    if (terminalUrl.trim() !== '' && !t) { setErr('The website address must start with https://'); return; }
    if (cashierUrl.trim() !== '' && !c) { setErr('The deposit address must start with https://'); return; }
    if (!t && !c) { setErr('Add a website address under Other website.'); return; }
    saveBroker({ ...initial, name: name.trim(), kind, terminalUrl: t ?? '', cashierUrl: c ?? '', account: account.trim().slice(0, 40), type, note: PRESETS.find((p) => p.kind === kind)?.steps ?? initial.note });
    onDone();
  };

  return (
    <div className="pf-form">
      <div className="pf-presets" role="group" aria-label="Platform">
        {PRESETS.map((p) => (
          <button key={p.kind} type="button" className={'pf-preset' + (kind === p.kind ? ' is-on' : '')} aria-pressed={kind === p.kind} onClick={() => pick(p.kind)}>
            <Landmark size={22} aria-hidden="true" /><strong>{p.name}</strong>
          </button>
        ))}
        <button type="button" className={'pf-preset' + (kind === 'custom' ? ' is-on' : '')} aria-pressed={kind === 'custom'} onClick={() => pick('custom')}>
          <Plus size={22} aria-hidden="true" /><strong>Other</strong>
        </button>
      </div>
      <div className="yk-grid2">
        <Field label="Account name or number" hint="For your reference only."><input className="yk-in" value={account} maxLength={40} onChange={(e) => setAccount(e.target.value)} /></Field>
        <Field label="Account type">
          <select className="yk-in" value={type} onChange={(e) => setType(e.target.value as AccountType)}>
            <option value="live">Live</option><option value="demo">Demo</option><option value="prop">Prop firm</option>
          </select>
        </Field>
      </div>
      {kind === 'custom' && <Field label="Broker name"><input className="yk-in" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>}
      <details className="pf-adv" open={adv} onToggle={(e) => setAdv((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>Other website</summary>
        <div className="yk-grid2">
          <Field label="Terminal website"><input className="yk-in" inputMode="url" value={terminalUrl} placeholder="https://" onChange={(e) => setTerminalUrl(e.target.value)} /></Field>
          <Field label="Deposit website"><input className="yk-in" inputMode="url" value={cashierUrl} placeholder="https://" onChange={(e) => setCashierUrl(e.target.value)} /></Field>
        </div>
      </details>
      <p className="yk-fhint">Never type a password here. You sign in on the broker's own page, inside the panel.</p>
      {err && <p className="yk-errmsg" role="alert">{err}</p>}
      <div className="yk-actions">
        <button type="button" className="yk-btn" onClick={save}>Save account</button>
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
    setFrame({ url, title: cur.name + (cur.account ? ' ' + cur.account : '') + (t === 'cashier' ? ' · Deposit' : '') });
    setPay(false);
  };

  return (
    <>
      <div className="pf-brokers">
        {brokers.map((b) => (
          <button key={b.id} type="button" className={'pf-broker' + (cur?.id === b.id ? ' is-on' : '')} aria-pressed={cur?.id === b.id}
            onClick={() => { setSel(b.id); setFrame(null); setEdit(null); setAsk(false); setPay(false); }}>
            <Landmark size={20} aria-hidden="true" />
            <span className="pf-item-txt"><strong>{b.name}</strong><small>{b.account || 'No account name'}</small></span>
            <Pill tone={b.type === 'live' ? 'bad' : b.type === 'prop' ? 'info' : 'ok'}>{b.type === 'live' ? 'Live' : b.type === 'prop' ? 'Prop' : 'Demo'}</Pill>
          </button>
        ))}
        <button type="button" className="pf-broker is-add" onClick={() => { setEdit(newBroker()); setFrame(null); }}><Plus size={20} aria-hidden="true" /> Add account</button>
      </div>

      {edit && <AccountForm key={edit.id} initial={edit} onDone={() => setEdit(null)} />}

      {!edit && cur && (
        <section className="pf-bcard">
          <div className="yk-actions">
            <button type="button" className="yk-btn" disabled={!cur.terminalUrl} onClick={() => open('terminal')}><Plug size={17} aria-hidden="true" /> Connect</button>
            <button type="button" className="yk-ghost" disabled={!cur.cashierUrl} onClick={() => setPay(true)}><Wallet size={16} aria-hidden="true" /> Deposit</button>
            <span className="yk-grow" />
            <button type="button" className="yk-ghost" onClick={() => setEdit(cur)}>Edit</button>
            {ask ? (
              <button type="button" className="yk-btn" onClick={() => { deleteBroker(cur.id); setAsk(false); setFrame(null); }}>Yes, remove</button>
            ) : (
              <button type="button" className="yk-ghost is-danger" onClick={() => setAsk(true)} aria-label="Remove account"><Trash2 size={16} aria-hidden="true" /></button>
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
            : <div className="yk-empty"><span>Press Connect, then sign in inside the panel.<br /><small>Your password is typed on the broker's own page. Yaks never sees or stores it.</small></span></div>}
        </section>
      )}
    </>
  );
}
// yk-eof
