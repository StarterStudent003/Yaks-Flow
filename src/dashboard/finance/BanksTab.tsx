import { useState } from 'react';
import { Landmark, Plug, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { Field } from '../kit';
import SiteFrame from './SiteFrame';
import { addBank, deleteBank, safeUrl, useFinance } from './store';

interface Preset { name: string; url: string; }
const PRESETS: Preset[] = [
  { name: 'GTBank', url: 'https://www.gtbank.com/' },
  { name: 'Access Bank', url: 'https://www.accessbankplc.com/' },
  { name: 'Zenith Bank', url: 'https://www.zenithbank.com/' },
  { name: 'First Bank', url: 'https://www.firstbanknigeria.com/' },
  { name: 'UBA', url: 'https://www.ubagroup.com/' },
  { name: 'Kuda', url: 'https://kuda.com/' },
  { name: 'Moniepoint', url: 'https://moniepoint.com/' },
  { name: 'Wise', url: 'https://wise.com/' },
  { name: 'PayPal', url: 'https://www.paypal.com/' },
  { name: 'Payoneer', url: 'https://www.payoneer.com/' },
];

export default function BanksTab() {
  const { banks } = useFinance();
  const [adding, setAdding] = useState<boolean>(false);
  const [pick, setPick] = useState<string>(PRESETS[0].name);
  const [name, setName] = useState<string>('');
  const [url, setUrl] = useState<string>('');
  const [label, setLabel] = useState<string>('');
  const [err, setErr] = useState<string>('');
  const [sel, setSel] = useState<string>('');
  const [frame, setFrame] = useState<{ url: string; title: string } | null>(null);
  const [ask, setAsk] = useState<string>('');
  const other = pick === 'Other';
  const cur = banks.find((b) => b.id === sel) ?? banks[0];

  const save = () => {
    const p = PRESETS.find((x) => x.name === pick);
    const n = other ? name.trim() : p?.name ?? '';
    const u = safeUrl(other ? url : p?.url ?? '');
    if (n === '') { setErr('Give the bank a name.'); return; }
    if (!u) { setErr('The website address must start with https://'); return; }
    addBank({ name: n.slice(0, 40), url: u, account: label.trim().slice(0, 40), note: '' });
    setAdding(false); setName(''); setUrl(''); setLabel(''); setErr('');
  };

  return (
    <>
      <div className="fin-warn" role="note">
        <ShieldAlert size={20} aria-hidden="true" />
        <p><strong>Your bank login stays with your bank.</strong> You sign in on the bank's own page. Yaks never asks for, sees or stores your password, PIN or card details. Before you sign in, check that the address shown above the page really is your bank's.</p>
      </div>
      <div className="pf-brokers">
        {banks.map((b) => (
          <button key={b.id} type="button" className={'pf-broker' + (cur?.id === b.id ? ' is-on' : '')} aria-pressed={cur?.id === b.id} onClick={() => { setSel(b.id); setFrame(null); setAsk(''); }}>
            <Landmark size={20} aria-hidden="true" />
            <span className="pf-item-txt"><strong>{b.name}</strong><small>{b.account || new URL(b.url).host}</small></span>
          </button>
        ))}
        <button type="button" className="pf-broker is-add" onClick={() => setAdding(true)}><Plus size={20} aria-hidden="true" /> Add bank</button>
      </div>

      {adding && (
        <div className="pf-form">
          <div className="yk-grid2">
            <Field label="Bank"><select className="yk-in" value={pick} onChange={(e) => setPick(e.target.value)}>
              {PRESETS.map((p) => <option key={p.name}>{p.name}</option>)}<option>Other</option></select></Field>
            <Field label="Account name or number" hint="For your reference only."><input className="yk-in" value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} /></Field>
            {other && <Field label="Bank name"><input className="yk-in" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>}
            {other && <Field label="Bank website"><input className="yk-in" inputMode="url" value={url} placeholder="https://" onChange={(e) => setUrl(e.target.value)} /></Field>}
          </div>
          {!other && <p className="yk-fhint">Address used: {PRESETS.find((p) => p.name === pick)?.url}. Use Other if your bank's address is different.</p>}
          {err && <p className="yk-errmsg" role="alert">{err}</p>}
          <div className="yk-actions">
            <button type="button" className="yk-btn" onClick={save}>Save bank</button>
            <button type="button" className="yk-ghost" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </div>
      )}

      {!adding && banks.length === 0 && <div className="yk-empty pf-empty"><span>No bank added yet.</span></div>}
      {!adding && cur && (
        <section className="pf-bcard">
          <div className="yk-actions">
            <button type="button" className="yk-btn" onClick={() => setFrame({ url: cur.url, title: cur.name })}><Plug size={17} aria-hidden="true" /> Open {cur.name}</button>
            <span className="yk-grow" />
            {ask === cur.id
              ? <button type="button" className="yk-btn" onClick={() => { deleteBank(cur.id); setAsk(''); setFrame(null); }}>Yes, remove</button>
              : <button type="button" className="yk-ghost is-danger" aria-label="Remove bank" onClick={() => setAsk(cur.id)}><Trash2 size={16} aria-hidden="true" /></button>}
          </div>
          {frame ? <SiteFrame url={frame.url} title={frame.title} onClose={() => setFrame(null)} />
            : <div className="yk-empty"><span>Press Open to use your bank's website inside this page.<br /><small>Bank mobile apps cannot run inside a web page, so the website is used instead.</small></span></div>}
        </section>
      )}
    </>
  );
}
// yk-eof
