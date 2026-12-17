import { useState } from 'react';
import { CalendarCheck, Flag, Flame, ShieldCheck, Trash2 } from 'lucide-react';
import Shell, { useTab } from '../shell';
import { Field } from '../kit';
import { Meter } from '../finance/charts';
import { CURRENCIES_ALL } from '../finance/forms';
import { useJournal } from '../journal/store';
import { addDays, todayKey } from '../setup/dates';
import { useFinance } from '../finance/store';
import { useRules } from '../risk/store';
import { useSetupStore } from '../setup/store';
import { addGoal, addHabit, addRoutine, addSuggested, addTask, clearDoneTasks, deleteGoal, deleteHabit, deleteRoutine, deleteTask, setGoalManual, toggleDone, toggleTask, useTasks } from './store';
import type { GoalMetric, RoutineKind } from './store';
import { discipline, goalValue, lastDays } from './score';

const TABS = [
  { id: 'today', label: 'Today', icon: CalendarCheck }, { id: 'goals', label: 'Goals', icon: Flag },
  { id: 'habits', label: 'Habits', icon: Flame }, { id: 'discipline', label: 'Discipline', icon: ShieldCheck },
] as const;

function Check({ label, done, onToggle, onDelete }: { label: string; done: boolean; onToggle: () => void; onDelete?: () => void }) {
  return (
    <li className={'sx-task' + (done ? ' is-done' : '')}>
      <input type="checkbox" checked={done} onChange={onToggle} aria-label={label} />
      <span>{label}</span>
      {onDelete && <button type="button" className="yk-iconbtn" aria-label={'Remove ' + label} onClick={onDelete}><Trash2 size={15} aria-hidden="true" /></button>}
    </li>
  );
}

function AddLine({ placeholder, onAdd }: { placeholder: string; onAdd: (t: string) => void }) {
  const [v, setV] = useState<string>('');
  const go = () => { if (v.trim() !== '') { onAdd(v); setV(''); } };
  return (
    <div className="yk-bar">
      <input className="yk-in" style={{ flex: 1, minWidth: 160 }} value={v} maxLength={80} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} />
      <button type="button" className="yk-btn" onClick={go} disabled={v.trim() === ''}>Add</button>
    </div>
  );
}

function Today() {
  const t = useTasks();
  const today = todayKey();
  const done = t.done[today] ?? [];
  const [title, setTitle] = useState<string>('');
  const [due, setDue] = useState<string>('');
  const [high, setHigh] = useState<boolean>(false);
  const open = t.tasks.filter((x) => !x.done).sort((a, b) => Number(b.high) - Number(a.high) || (a.due || '9').localeCompare(b.due || '9'));
  const finished = t.tasks.filter((x) => x.done);
  const group = (kind: RoutineKind, name: string, hint: string) => {
    const items = t.routines.filter((r) => r.kind === kind);
    return (
      <section>
        <h3 className="fin-h">{name} {items.length > 0 && <small className="yk-fhint">{items.filter((r) => done.includes(r.id)).length} of {items.length}</small>}</h3>
        {items.length === 0 ? <p className="yk-fhint">{hint}</p> : <ul className="sx-list">{items.map((r) => <Check key={r.id} label={r.title} done={done.includes(r.id)} onToggle={() => toggleDone(today, r.id)} onDelete={() => deleteRoutine(r.id)} />)}</ul>}
        <AddLine placeholder={'Add to ' + name.toLowerCase()} onAdd={(x) => addRoutine(x, kind)} />
      </section>
    );
  };
  return (
    <>
      {t.routines.length === 0 && (
        <div className="yk-empty pf-empty"><span>Your checklists are empty.<br /><button type="button" className="yk-textbtn" onClick={addSuggested}>Add a suggested starting list</button> or write your own below.</span></div>
      )}
      {group('premarket', 'Pre-market routine', 'Things to do before the session starts.')}
      {group('daily', 'Daily checklist', 'Rules to confirm before the day ends.')}
      <section>
        <h3 className="fin-h">Tasks</h3>
        <div className="pf-form">
          <div className="yk-grid2">
            <Field label="Task"><input className="yk-in" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Review last week’s losses" /></Field>
            <Field label="Due (optional)"><input className="yk-in" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          </div>
          <label className="yk-check"><input type="checkbox" checked={high} onChange={(e) => setHigh(e.target.checked)} /> High priority</label>
          <div className="yk-actions"><button type="button" className="yk-btn" disabled={title.trim() === ''} onClick={() => { addTask(title, due, high); setTitle(''); setDue(''); setHigh(false); }}>Add task</button></div>
        </div>
        {open.length === 0 ? <p className="yk-fhint">No open tasks.</p> : (
          <ul className="sx-list">{open.map((x) => <Check key={x.id} label={(x.high ? '! ' : '') + x.title + (x.due ? ' · due ' + x.due + (x.due < today ? ' (overdue)' : '') : '')} done={false} onToggle={() => toggleTask(x.id)} onDelete={() => deleteTask(x.id)} />)}</ul>
        )}
        {finished.length > 0 && (
          <details><summary className="yk-fhint">Finished ({finished.length})</summary>
            <ul className="sx-list">{finished.slice(0, 30).map((x) => <Check key={x.id} label={x.title} done onToggle={() => toggleTask(x.id)} onDelete={() => deleteTask(x.id)} />)}</ul>
            <button type="button" className="yk-textbtn" onClick={clearDoneTasks}>Clear finished tasks</button></details>
        )}
      </section>
    </>
  );
}

function Goals() {
  const { goals } = useTasks();
  useJournal();
  const fin = useFinance();
  const [title, setTitle] = useState<string>('');
  const [metric, setMetric] = useState<GoalMetric>('profit');
  const [period, setPeriod] = useState<'week' | 'month'>('month');
  const [target, setTarget] = useState<string>('');
  const [cur, setCur] = useState<string>(fin.accounts.find((a) => a.kind === 'trading')?.currency ?? 'USD');
  const tg = Number(target.replace(',', '.'));
  const ok = title.trim() !== '' && Number.isFinite(tg) && tg > 0;
  return (
    <>
      <div className="pf-form">
        <div className="yk-grid2">
          <Field label="Goal"><input className="yk-in" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Grow the account 5% this month" /></Field>
          <Field label="Measured by"><select className="yk-in" value={metric} onChange={(e) => setMetric(e.target.value as GoalMetric)}>
            <option value="profit">Net profit (from the journal)</option><option value="trades">Number of trades (journal)</option><option value="winrate">Win rate % (journal)</option><option value="manual">I will update it myself</option></select></Field>
          {metric !== 'manual' && <Field label="Period"><select className="yk-in" value={period} onChange={(e) => setPeriod(e.target.value as 'week' | 'month')}><option value="week">This week</option><option value="month">This month</option></select></Field>}
          {metric === 'profit' && <Field label="Currency"><select className="yk-in" value={cur} onChange={(e) => setCur(e.target.value)}>{CURRENCIES_ALL.map((c) => <option key={c}>{c}</option>)}</select></Field>}
          <Field label="Target"><input className="yk-in" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
        </div>
        <div className="yk-actions"><button type="button" className="yk-btn" disabled={!ok} onClick={() => { addGoal({ title: title.trim(), metric, period, target: tg, currency: cur, manual: 0 }); setTitle(''); setTarget(''); }}>Add goal</button></div>
      </div>
      {goals.length === 0 ? <div className="yk-empty pf-empty"><span>No goals yet. Automatic goals follow your Trade Journal.</span></div> : (
        <ul className="sx-list">{goals.map((g) => {
          const v = goalValue(g);
          const r = Math.max(0, Math.min(1, v.ratio));
          return (
            <li key={g.id} className="sx-detail">
              <div className="yk-bar"><strong>{g.title}</strong><span className="yk-grow" /><button type="button" className="yk-iconbtn" aria-label={'Delete goal ' + g.title} onClick={() => deleteGoal(g.id)}><Trash2 size={15} aria-hidden="true" /></button></div>
              <Meter label={v.text + ' of ' + g.target + (g.metric === 'winrate' ? '%' : g.metric === 'profit' ? ' ' + g.currency : '')} value={Math.round(r * 100) + '%'} of={r} tone={r >= 1 ? 'ok' : r >= 0.5 ? 'warn' : 'bad'} />
              {g.metric === 'manual' && <Field label="Progress so far"><input className="yk-in" inputMode="decimal" value={String(g.manual)} onChange={(e) => { const n = Number(e.target.value.replace(',', '.')); if (Number.isFinite(n)) setGoalManual(g.id, n); }} /></Field>}
              <small className="yk-fhint">{g.metric === 'manual' ? 'Updated by you.' : g.period === 'week' ? 'This week, from your closed trades.' : 'This month, from your closed trades.'}</small>
            </li>);
        })}</ul>
      )}
    </>
  );
}

/** Days in a row up to today. A day that is still open does not break the streak. */
function streakOf(id: string, done: Record<string, string[]>): number {
  const today = todayKey();
  let d = (done[today] ?? []).includes(id) ? today : addDays(today, -1);
  let n = 0;
  while ((done[d] ?? []).includes(id) && n < 1000) { n++; d = addDays(d, -1); }
  return n;
}

function Habits() {
  const { habits, done } = useTasks();
  const days = lastDays(14);
  const today = todayKey();
  return (
    <>
      <AddLine placeholder="New habit, for example No trading after 6 pm" onAdd={addHabit} />
      {habits.length === 0 ? <div className="yk-empty pf-empty"><span>No habits yet.</span></div> : (
        <ul className="sx-list">{habits.map((h) => {
          const streak = streakOf(h.id, done);
          return (
            <li key={h.id} className="sx-detail">
              <Check label={h.title} done={(done[today] ?? []).includes(h.id)} onToggle={() => toggleDone(today, h.id)} onDelete={() => deleteHabit(h.id)} />
              <div className="sx-dots" aria-label="Last 14 days">{days.map((d) => <i key={d} className={(done[d] ?? []).includes(h.id) ? 'on' : ''} title={d} />)}</div>
              <small className="yk-fhint">{streak > 0 ? streak + (streak === 1 ? ' day' : ' days') + ' in a row' : 'No streak yet'}</small>
            </li>);
        })}</ul>
      )}
    </>
  );
}

function Discipline() {
  useTasks(); useJournal(); useRules(); useFinance(); useSetupStore();
  const d = discipline();
  return (
    <>
      <div className="yk-bar" style={{ alignItems: 'center', gap: 20 }}>
        <div className="sx-ring" style={{ ['--p' as string]: d.score ?? 0, ['--c' as string]: (d.score ?? 0) >= 75 ? '#17c964' : (d.score ?? 0) >= 50 ? '#E0A100' : '#C8192E' }} role="img" aria-label={d.score === null ? 'No score yet' : 'Discipline score ' + d.score + ' out of 100'}>
          <div><b>{d.score === null ? '—' : d.score}</b></div>
        </div>
        <p className="yk-fhint" style={{ flex: 1, minWidth: 220 }}>{d.score === null ? 'Your score appears once you tick checklist items or record trades.' : 'Your score for the last 7 days, out of 100. Only the parts below that have data count.'}</p>
      </div>
      <ul className="sx-list">{d.parts.map((p) => (
        <li key={p.id} className="sx-detail">
          <Meter label={p.label + ' (weight ' + p.weight + ')'} value={p.value === null ? 'No data' : Math.round(p.value * 100) + '%'} of={p.value ?? 0} tone={p.value === null ? 'warn' : p.value >= 0.75 ? 'ok' : p.value >= 0.5 ? 'warn' : 'bad'} />
          <small className="yk-fhint">{p.note}</small>
        </li>))}</ul>
      <p className="yk-fhint">A weighted average of what you recorded. It is a mirror for your habits, not a grade, and it cannot see trades you did not log.</p>
    </>
  );
}

export default function TasksPage() {
  const [tab, go] = useTab(TABS);
  return (
    <Shell title="Tasks & Trading Discipline" lead="Checklists, goals, habits and your discipline score." tabs={TABS} tab={tab} onTab={go}>
      {tab === 'today' && <Today />}
      {tab === 'goals' && <Goals />}
      {tab === 'habits' && <Habits />}
      {tab === 'discipline' && <Discipline />}
    </Shell>
  );
}
// yk-eof
