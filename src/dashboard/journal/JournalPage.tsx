import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Camera, Download, ListChecks, Plus, Trash2, X } from 'lucide-react';
import Shell, { Metric, useTab } from '../shell';
import { Field } from '../kit';
import { csvCell } from '../finance/calc';
import { useFinance } from '../finance/store';
import { label as pairLabel } from '../setup/instruments';
import { deleteImage, getImage, saveImage } from '../setup/images';
import { getState } from '../setup/store';
import { openedAtKey, closedAtKey, csvTrades, fmtSigned, isClosed, outcome, pipsOf, rMultiple, stats, mainCurrency, currenciesOf, sessionKey } from './calc';
import { deleteTrade, newTrade, patchTrade, useJournal } from './store';
import TradeForm from './TradeForm';
import type { Trade } from './types';
import { notify } from '../notify';

const TABS = [{ id: 'trades', label: 'Trades', icon: BookOpen }, { id: 'lessons', label: 'Lessons', icon: ListChecks }] as const;

function Shot({ id, onOpen, onRemove }: { id: string; onOpen: (url: string) => void; onRemove: () => void }) {
  const [url, setUrl] = useState<string>('');
  useEffect(() => {
    let dead = false; let made = '';
    void getImage(id).then((b) => { if (b && !dead) { made = URL.createObjectURL(b); setUrl(made); } }).catch(() => { /* missing picture */ });
    return () => { dead = true; if (made) URL.revokeObjectURL(made); };
  }, [id]);
  return (
    <span className="sx-shot" style={{ display: 'inline-block' }}>
      <button type="button" className="sx-shot" onClick={() => url && onOpen(url)} aria-label="Open screenshot">{url ? <img src={url} alt="Trade screenshot" /> : null}</button>
      <b role="button" tabIndex={0} aria-label="Remove screenshot" onClick={onRemove} onKeyDown={(e) => { if (e.key === 'Enter') onRemove(); }}><X size={12} /></b>
    </span>
  );
}

function Detail({ t, onEdit, onClose: onCloseTrade }: { t: Trade; onEdit: () => void; onClose: () => void }) {
  const fin = useFinance();
  const [ask, setAsk] = useState<boolean>(false);
  const [lesson, setLesson] = useState<string>(t.lesson);
  const [light, setLight] = useState<string>('');
  const file = useRef<HTMLInputElement | null>(null);
  const r = rMultiple(t); const pips = pipsOf(t);
  const acc = fin.accounts.find((a) => a.id === t.accountId);
  const posted = t.txId !== '' && fin.txs.some((x) => x.id === t.txId);
  const report = useMemo(() => t.recordId !== '' && getState().confirmed.some((c) => c.id === t.recordId), [t.recordId]);
  const add = async (fl: FileList | null) => {
    if (!fl) return;
    const out = [...t.shots];
    for (const f of Array.from(fl).slice(0, 6)) { try { out.push(await saveImage(f)); } catch { notify({ kind: 'warning', title: 'A screenshot could not be saved.', log: false }); } }
    patchTrade(t.id, { shots: out });
  };
  return (
    <div className="sx-detail">
      <div className="sx-kv">
        <div><small>Opened</small><b>{new Date(t.openedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</b></div>
        {isClosed(t) && <div><small>Closed</small><b>{new Date(t.closedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</b></div>}
        <div><small>Session</small><b>{sessionKey(t)}</b></div>
        <div><small>Timeframe</small><b>{t.timeframe}</b></div>
        <div><small>Entry / Exit</small><b>{t.entry || '—'} / {t.exit || '—'}</b></div>
        <div><small>Stop / Target</small><b>{t.stopLoss || '—'} / {t.takeProfit || '—'}</b></div>
        <div><small>Lots</small><b>{t.lots || '—'}</b></div>
        <div><small>Money risked</small><b>{t.risk > 0 ? fmtSigned(t.risk, t.currency, false) : '—'}</b></div>
        {r !== null && <div><small>Result in R</small><b>{r > 0 ? '+' : ''}{r} R</b></div>}
        {pips !== null && <div><small>Pips</small><b>{pips > 0 ? '+' : ''}{pips}</b></div>}
        {t.emotion && <div><small>Feeling</small><b>{t.emotion}</b></div>}
        {t.followedPlan !== null && <div><small>Followed plan</small><b>{t.followedPlan ? 'Yes' : 'No'}</b></div>}
        {t.rating > 0 && <div><small>Execution</small><b>{t.rating} / 5</b></div>}
        {acc && <div><small>Account</small><b>{acc.name}{posted ? ' · in Finance' : ''}</b></div>}
        {report && <div><small>Setup</small><b>Linked to a confirmed setup</b></div>}
      </div>
      {t.notes && <p className="yk-fhint" style={{ whiteSpace: 'pre-wrap' }}>{t.notes}</p>}
      <Field label="Lesson learned" wide>
        <textarea className="yk-in" value={lesson} maxLength={2000} onChange={(e) => setLesson(e.target.value)} onBlur={() => { if (lesson !== t.lesson) { patchTrade(t.id, { lesson }); notify({ kind: 'saved', title: 'Lesson saved', log: false }); } }} />
      </Field>
      <div className="sx-shots">
        {t.shots.map((s) => <Shot key={s.id} id={s.id} onOpen={setLight} onRemove={() => { void deleteImage(s.id).catch(() => { /* gone */ }); patchTrade(t.id, { shots: t.shots.filter((x) => x.id !== s.id) }); }} />)}
        <button type="button" className="yk-ghost" onClick={() => file.current?.click()}><Camera size={16} aria-hidden="true" /> Add screenshot</button>
        <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
      </div>
      <div className="yk-actions">
        {t.status === 'open' && <button type="button" className="yk-btn" onClick={onCloseTrade}>Close trade</button>}
        <button type="button" className="yk-ghost" onClick={onEdit}>Edit</button>
        {ask
          ? <><button type="button" className="yk-btn" onClick={() => deleteTrade(t.id, true)}>{posted ? 'Delete trade and its Finance entry' : 'Delete trade'}</button><button type="button" className="yk-ghost" onClick={() => setAsk(false)}>Keep</button></>
          : <button type="button" className="yk-textbtn" onClick={() => setAsk(true)}><Trash2 size={15} aria-hidden="true" /> Delete</button>}
      </div>
      {light && <div className="sx-light" role="dialog" aria-label="Screenshot" onClick={() => setLight('')}><img src={light} alt="Trade screenshot" /></div>}
    </div>
  );
}

function TradesTab() {
  const { trades } = useJournal();
  const fin = useFinance();
  const [adding, setAdding] = useState<Trade | null>(null);
  const [editing, setEditing] = useState<{ t: Trade; closing: boolean } | null>(null);
  const [openId, setOpenId] = useState<string>('');
  const [q, setQ] = useState<string>('');
  const [pair, setPair] = useState<string>('');
  const [res, setRes] = useState<string>('');
  const [strat, setStrat] = useState<string>('');
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const cur0 = fin.accounts.find((a) => a.kind === 'trading')?.currency ?? getState().settings.currency;
  const pairsIn = Array.from(new Set(trades.map((t) => t.pair)));
  const strats = Array.from(new Set(trades.map((t) => t.strategy).filter((s) => s !== '')));
  const rows = useMemo(() => trades.filter((t) => {
    if (pair && t.pair !== pair) return false;
    if (strat && t.strategy !== strat) return false;
    if (res === 'open' && t.status !== 'open') return false;
    if ((res === 'win' || res === 'loss' || res === 'even') && (!isClosed(t) || outcome(t) !== res)) return false;
    const k = isClosed(t) ? closedAtKey(t) : openedAtKey(t);
    if (from && k < from) return false;
    if (to && k > to) return false;
    if (q && !(t.notes + ' ' + t.lesson + ' ' + t.strategy + ' ' + t.pair).toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }).sort((a, b) => (b.closedAt || b.openedAt).localeCompare(a.closedAt || a.openedAt)), [trades, pair, strat, res, from, to, q]);
  const cur = mainCurrency(rows) || cur0;
  const s = stats(rows.filter((t) => t.currency === cur));
  const mixed = currenciesOf(rows).length > 1;
  const download = () => {
    const url = URL.createObjectURL(new Blob([csvTrades(rows, csvCell)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'trade-journal.csv'; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const formOpen = adding !== null || editing !== null;

  return (
    <>
      <div className="pf-metrics">
        <Metric label="Closed trades" value={String(s.count)} />
        <Metric label="Win rate" value={s.winRate === null ? '—' : Math.round(s.winRate * 100) + '%'} />
        <Metric label={'Net result' + (mixed ? ' (' + cur + ')' : '')} value={s.count ? fmtSigned(s.net, cur) : '—'} tone={s.net > 0 ? 'pos' : s.net < 0 ? 'neg' : ''} />
        <Metric label="Open now" value={String(trades.filter((t) => t.status === 'open').length)} />
      </div>
      {mixed && <p className="yk-fhint">Your trades use more than one currency. Totals show {cur} only; currencies are never added together.</p>}
      <div className="sx-bar">
        <Field label="Search"><input className="yk-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Notes, lessons…" /></Field>
        <Field label="Pair"><select className="yk-in" value={pair} onChange={(e) => setPair(e.target.value)}><option value="">All</option>{pairsIn.map((p) => <option key={p} value={p}>{pairLabel(p)}</option>)}</select></Field>
        <Field label="Result"><select className="yk-in" value={res} onChange={(e) => setRes(e.target.value)}><option value="">All</option><option value="open">Open</option><option value="win">Wins</option><option value="loss">Losses</option><option value="even">Break-even</option></select></Field>
        <Field label="Strategy"><select className="yk-in" value={strat} onChange={(e) => setStrat(e.target.value)}><option value="">All</option>{strats.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="From"><input className="yk-in" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input className="yk-in" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <div className="yk-bar">
        <button type="button" className="yk-btn" onClick={() => { setEditing(null); setAdding(newTrade(getState().settings.currency ? (trades[0]?.pair ?? 'XAUUSD') : 'XAUUSD', 'H1', cur0)); }}><Plus size={17} aria-hidden="true" /> Add trade</button>
        <span className="yk-grow" />
        <button type="button" className="yk-ghost" onClick={download} disabled={rows.length === 0}><Download size={16} aria-hidden="true" /> CSV</button>
      </div>
      {adding && <TradeForm initial={adding} closing={false} onDone={() => setAdding(null)} />}
      {editing && <TradeForm initial={editing.t} closing={editing.closing} onDone={() => setEditing(null)} />}
      {rows.length === 0 ? (
        <div className="yk-empty pf-empty"><span>{trades.length === 0 ? 'No trades yet. Add your first trade. Every number in Reports, Risk and the Overview comes from the trades you record here.' : 'No trades match these filters.'}</span></div>
      ) : (
        <ul className="sx-list">
          {rows.slice(0, 300).map((t) => {
            const r = rMultiple(t); const open = openId === t.id && !formOpen;
            return (
              <li key={t.id}>
                <button type="button" className={'sx-row' + (open ? ' is-open' : '')} aria-expanded={open} onClick={() => setOpenId(open ? '' : t.id)}>
                  <span><strong>{pairLabel(t.pair)} · {t.direction === 'buy' ? 'Buy' : 'Sell'}</strong><br /><small>{new Date(t.closedAt || t.openedAt).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}{t.strategy ? ' · ' + t.strategy : ''}{t.status === 'open' ? ' · Open' : ''}</small></span>
                  <span className="sx-r">{isClosed(t) ? <strong className={t.pnl > 0 ? 'sx-pos' : t.pnl < 0 ? 'sx-neg' : ''}>{fmtSigned(t.pnl, t.currency)}</strong> : <strong>Running</strong>}<br /><small>{r !== null ? (r > 0 ? '+' : '') + r + ' R' : t.timeframe}</small></span>
                </button>
                {open && <Detail t={t} onEdit={() => { setAdding(null); setEditing({ t, closing: false }); }} onClose={() => { setAdding(null); setEditing({ t, closing: true }); }} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function LessonsTab() {
  const { trades } = useJournal();
  const [id, setId] = useState<string>('');
  const closed = trades.filter(isClosed).sort((a, b) => b.closedAt.localeCompare(a.closedAt));
  const withL = closed.filter((t) => t.lesson.trim() !== '');
  const without = closed.filter((t) => t.lesson.trim() === '');
  const [txt, setTxt] = useState<string>('');
  return (
    <>
      <p className="yk-fhint">{closed.length === 0 ? 'Lessons come from your closed trades.' : withL.length + ' of ' + closed.length + ' closed trades have a lesson.'}</p>
      {without.length > 0 && (
        <>
          <h3 className="fin-h">Waiting for a lesson</h3>
          <ul className="sx-list">{without.slice(0, 8).map((t) => (
            <li key={t.id}>
              <button type="button" className={'sx-row' + (id === t.id ? ' is-open' : '')} onClick={() => { setId(id === t.id ? '' : t.id); setTxt(''); }}>
                <span><strong>{pairLabel(t.pair)} · {t.direction === 'buy' ? 'Buy' : 'Sell'}</strong><br /><small>{closedAtKey(t)}</small></span>
                <strong className={t.pnl >= 0 ? 'sx-pos' : 'sx-neg'}>{fmtSigned(t.pnl, t.currency)}</strong>
              </button>
              {id === t.id && (
                <div className="sx-detail">
                  <Field label="What did this trade teach you?" wide><textarea className="yk-in" value={txt} maxLength={2000} onChange={(e) => setTxt(e.target.value)} /></Field>
                  <div className="yk-actions"><button type="button" className="yk-btn" disabled={txt.trim() === ''} onClick={() => { patchTrade(t.id, { lesson: txt.trim() }); notify({ kind: 'saved', title: 'Lesson saved' }); setId(''); }}>Save lesson</button></div>
                </div>
              )}
            </li>))}</ul>
        </>
      )}
      <h3 className="fin-h">Lessons learned</h3>
      {withL.length === 0 ? <div className="yk-empty pf-empty"><span>No lessons yet.</span></div> : (
        <ul className="sx-list">{withL.slice(0, 200).map((t) => (
          <li key={t.id} className="sx-detail">
            <div className="yk-bar"><strong>{pairLabel(t.pair)} · {closedAtKey(t)}</strong><span className="yk-grow" /><strong className={t.pnl >= 0 ? 'sx-pos' : 'sx-neg'}>{fmtSigned(t.pnl, t.currency)}</strong></div>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{t.lesson}</p>
          </li>))}</ul>
      )}
    </>
  );
}

export default function JournalPage() {
  const [tab, go] = useTab(TABS);
  return (
    <Shell title="Trade Journal" lead="Record and review every completed trade." tabs={TABS} tab={tab} onTab={go}>
      {tab === 'trades' ? <TradesTab /> : <LessonsTab />}
    </Shell>
  );
}
// yk-eof
