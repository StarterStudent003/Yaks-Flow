import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Star } from 'lucide-react';
import { Pill } from '../kit';
import { usePairs } from '../setup/pairs';
import { TIMEFRAMES } from '../setup/config';
import { label as pairLabel } from '../setup/instruments';
import PairAvatar from './PairAvatar';
import { SignedImg, ago } from './Parts';
import { createAnalysis, loadAll, saveAnalysis, useAnalyses } from './store';
import { BIAS_HEX, STATUSES } from './types';
import type { Analysis, Status } from './types';

type Filter = 'all' | 'star' | Status;

function Card({ a, cover, onOpen }: { a: Analysis; cover: string | undefined; onOpen: () => void }) {
  return (
    <li className="ac-item">
      <button type="button" className="ac-itembtn" onClick={onOpen} aria-label={'Open ' + a.title}>
        <span className="ac-thumb">{cover ? <SignedImg path={cover} alt="" /> : <PairAvatar pair={a.pair} accent={a.accent} bias={a.bias} size={72} />}</span>
        <span className="ac-itemtxt">
          <span className="ac-itemtop"><PairAvatar pair={a.pair} accent={a.accent} bias={a.bias} size={34} /><b>{pairLabel(a.pair)}</b><em>{a.timeframe}</em></span>
          <strong>{a.title}</strong>
          <span className="ac-chips"><i className="ac-chip" style={{ color: BIAS_HEX[a.bias] }}>{a.bias}</i><i className="ac-chip">{a.status}</i><small>{ago(a.updated_at)}</small></span>
        </span>
      </button>
      <button type="button" className={'ac-star' + (a.starred ? ' is-on' : '')} aria-pressed={a.starred} aria-label={a.starred ? 'Remove star' : 'Star'} onClick={() => void saveAnalysis(a.id, { starred: !a.starred })}><Star size={18} aria-hidden="true" /></button>
    </li>
  );
}

export default function Library({ onOpen }: { onOpen: (id: string) => void }) {
  const st = useAnalyses();
  const pairs = usePairs();
  const [q, setQ] = useState<string>('');
  const [f, setF] = useState<Filter>('all');
  const [pf, setPf] = useState<string>('');
  const [mk, setMk] = useState<boolean>(false);
  const [pair, setPair] = useState<string>(pairs[0] ?? 'XAUUSD');
  const [tf, setTf] = useState<string>('H1');
  const [title, setTitle] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  useEffect(() => { void loadAll(); }, []);

  const list = useMemo(() => st.items.filter((a) => (f === 'all' ? a.status !== 'archived' : f === 'star' ? a.starred : a.status === f) && (pf === '' || a.pair === pf)
    && (q.trim() === '' || (a.title + ' ' + a.pair).toLowerCase().includes(q.trim().toLowerCase()))), [st.items, f, pf, q]);
  const used = useMemo(() => [...new Set(st.items.map((a) => a.pair))], [st.items]);
  const create = async () => {
    setBusy(true);
    const a = await createAnalysis(pair, tf, title);
    setBusy(false);
    if (a) { setMk(false); setTitle(''); onOpen(a.id); }
  };
  const FILTERS: { id: Filter; label: string }[] = [{ id: 'all', label: 'Active' }, { id: 'star', label: 'Starred' }, ...STATUSES.map((s) => ({ id: s as Filter, label: s[0].toUpperCase() + s.slice(1) }))];
  return (
    <div className="ac-lib">
      <div className="ac-libhead">
        <div className="ac-search"><Search size={18} aria-hidden="true" /><input className="yk-in" type="search" placeholder="Search analyses" aria-label="Search analyses" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button type="button" className="yk-btn" onClick={() => setMk(true)}><Plus size={17} aria-hidden="true" /> New analysis</button>
      </div>
      <div className="ac-filters" role="group" aria-label="Filter">
        {FILTERS.map((x) => <button key={x.id} type="button" className={f === x.id ? 'is-on' : ''} aria-pressed={f === x.id} onClick={() => setF(x.id)}>{x.label}</button>)}
        {used.length > 1 && <select className="yk-in" aria-label="Pair" value={pf} onChange={(e) => setPf(e.target.value)}><option value="">All pairs</option>{used.map((p) => <option key={p} value={p}>{pairLabel(p)}</option>)}</select>}
      </div>
      {st.error !== '' && <div className="ac-err" role="alert">{st.error} <button type="button" className="ac-link" onClick={() => void loadAll()}>Try again</button></div>}
      {st.loading && !st.loaded && <p className="ac-muted">Loading your analyses…</p>}
      {st.loaded && st.error === '' && list.length === 0 && (
        <div className="ac-empty"><h3>{st.items.length === 0 ? 'Your first analysis' : 'Nothing matches'}</h3>
          <p>{st.items.length === 0 ? 'Each analysis keeps the chart, your drawings, levels, checklist, news, files and a shareable card in one place.' : 'Change the filter or search.'}</p>
          {st.items.length === 0 && <button type="button" className="yk-btn" onClick={() => setMk(true)}><Plus size={17} aria-hidden="true" /> Start one</button>}</div>
      )}
      <ul className="ac-grid">{list.map((a) => <Card key={a.id} a={a} cover={a.cover_file ? st.covers[a.cover_file] : undefined} onOpen={() => onOpen(a.id)} />)}</ul>
      {mk && (
        <div className="ac-sheetwrap" role="dialog" aria-modal="true" aria-label="New analysis">
          <div className="ac-scrim" onClick={() => setMk(false)} />
          <div className="ac-sheet">
            <h3>New analysis</h3>
            <label className="ac-lab">Pair<select className="yk-in" value={pair} onChange={(e) => setPair(e.target.value)}>{(pairs.includes(pair) ? pairs : [pair, ...pairs]).map((p) => <option key={p} value={p}>{pairLabel(p)}</option>)}</select></label>
            <label className="ac-lab">Timeframe<select className="yk-in" value={tf} onChange={(e) => setTf(e.target.value)}>{TIMEFRAMES.filter((t) => t.label !== 'S1').map((t) => <option key={t.label} value={t.label}>{t.label}</option>)}</select></label>
            <label className="ac-lab">Title (optional)<input className="yk-in" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="London open plan" /></label>
            <div className="ac-row"><button type="button" className="yk-ghost" onClick={() => setMk(false)}>Cancel</button><button type="button" className="yk-btn" disabled={busy} onClick={() => void create()}>{busy ? 'Creating…' : 'Create'}</button></div>
          </div>
        </div>
      )}
      <Pill tone="info">{st.items.length} saved</Pill>
    </div>
  );
}
// yk-eof
