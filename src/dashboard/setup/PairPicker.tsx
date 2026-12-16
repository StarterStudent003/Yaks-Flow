import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import './pairpicker.css';
import { CATALOG, isPairCode, label } from './instruments';
import { addPair, removePair, usePairs } from './pairs';

interface Props { value: string; onChange: (p: string) => void; disabled?: boolean; }

/** A pair list that starts with the basics and lets you find and add any other pair. */
export default function PairPicker({ value, onChange, disabled }: Props) {
  const list = usePairs();
  const [open, setOpen] = useState<boolean>(false);
  const [q, setQ] = useState<string>('');
  const shown = list.includes(value) ? list : [value, ...list];
  const query = q.replace(/[^a-zA-Z]/g, '').toUpperCase();
  const hits = useMemo(
    () => (query === '' ? [] : CATALOG.filter((p) => !list.includes(p) && p.includes(query)).slice(0, 8)),
    [query, list],
  );
  const custom = isPairCode(query) && !CATALOG.includes(query) && !list.includes(query);
  const pick = (p: string) => { addPair(p); onChange(p); setQ(''); setOpen(false); };

  return (
    <div className="ds-pairpick">
      <div className="ds-pairrow">
        <select className="ds-in" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label="Pair">
          {shown.map((p) => <option key={p} value={p}>{label(p)}</option>)}
        </select>
        <button type="button" className="ds-btn ds-pairfind" disabled={disabled} aria-expanded={open} onClick={() => setOpen(!open)}>
          <Search size={16} aria-hidden="true" /><span>Find</span>
        </button>
      </div>
      {value.startsWith('XAU') && <small className="ds-hint">Gold: 1 pip = 0.10 in price, 1 lot = 100 ounces.</small>}
      {open && (
        <div className="ds-pairbox">
          <input className="ds-in" autoFocus value={q} placeholder="Type a pair, for example AUDCAD" maxLength={8}
            onChange={(e) => setQ(e.target.value)} aria-label="Find a pair" />
          <ul className="ds-pairhits">
            {hits.map((p) => (
              <li key={p}><button type="button" onClick={() => pick(p)}><Plus size={15} aria-hidden="true" /> {label(p)}</button></li>
            ))}
            {custom && (
              <li><button type="button" onClick={() => pick(query)}><Plus size={15} aria-hidden="true" /> Add {label(query)}<small>Not in the list. Make sure the chart accepts it.</small></button></li>
            )}
            {query !== '' && hits.length === 0 && !custom && <li className="ds-pairno">{list.includes(query) ? 'Already in your list.' : 'No match. Type all six letters to add a custom pair.'}</li>}
          </ul>
          <div className="ds-chips" aria-label="Your pairs">
            {list.map((p) => (
              <span key={p} className="ds-paircip">
                {label(p)}
                {list.length > 1 && p !== value && (
                  <button type="button" onClick={() => removePair(p)} aria-label={'Remove ' + label(p)}><X size={13} aria-hidden="true" /></button>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
// yk-eof
