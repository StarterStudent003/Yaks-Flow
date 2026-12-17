import { createPersisted } from '../persist';
import { uid } from '../setup/store';
import { notify } from '../notify';

export type RoutineKind = 'premarket' | 'daily';
export interface Routine { id: string; title: string; kind: RoutineKind; }
export interface Habit { id: string; title: string; }
export interface TaskItem { id: string; title: string; due: string; high: boolean; done: boolean; doneAt: string; createdAt: string; }
export type GoalMetric = 'profit' | 'trades' | 'winrate' | 'manual';
export interface Goal { id: string; title: string; metric: GoalMetric; period: 'week' | 'month'; target: number; currency: string; manual: number; createdAt: string; }
interface TState { v: 1; routines: Routine[]; habits: Habit[]; tasks: TaskItem[]; goals: Goal[]; done: Record<string, string[]>; }

const isStr = (v: unknown): v is string => typeof v === 'string';
const rec = (i: unknown): i is Record<string, unknown> => typeof i === 'object' && i !== null;
const store = createPersisted<TState>('yk.tasks.v1', () => ({ v: 1, routines: [], habits: [], tasks: [], goals: [], done: {} }), (raw) => {
  if (!rec(raw)) return null;
  const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
  const done: Record<string, string[]> = {};
  if (rec(raw.done)) Object.entries(raw.done).forEach(([k, v]) => { if (Array.isArray(v)) done[k] = v.filter(isStr); });
  return {
    v: 1,
    routines: arr(raw.routines).filter((x): x is Routine => rec(x) && isStr(x.id) && isStr(x.title) && (x.kind === 'premarket' || x.kind === 'daily')),
    habits: arr(raw.habits).filter((x): x is Habit => rec(x) && isStr(x.id) && isStr(x.title)),
    tasks: arr(raw.tasks).filter((x): x is TaskItem => rec(x) && isStr(x.id) && isStr(x.title) && typeof x.done === 'boolean'),
    goals: arr(raw.goals).filter((x): x is Goal => rec(x) && isStr(x.id) && isStr(x.title) && typeof x.target === 'number'),
    done,
  };
});

export const useTasks = store.use;
export const getTasks = store.get;
const now = (): string => new Date().toISOString();

export const SUGGESTED: { title: string; kind: RoutineKind }[] = [
  { title: 'Check the economic calendar', kind: 'premarket' }, { title: 'Mark my levels on the chart', kind: 'premarket' },
  { title: 'Set my bias for the day', kind: 'premarket' }, { title: 'Confirm my risk per trade', kind: 'premarket' },
  { title: 'Took only setups that follow my rules', kind: 'daily' }, { title: 'Respected my stop-loss', kind: 'daily' },
  { title: 'Journaled every trade', kind: 'daily' }, { title: 'No revenge trading', kind: 'daily' },
];

export function addRoutine(title: string, kind: RoutineKind): void {
  store.set((s) => ({ ...s, routines: [...s.routines, { id: uid(), title: title.trim().slice(0, 80), kind }] }));
  notify({ kind: 'created', title: 'Checklist item added', body: title.trim().slice(0, 80), log: false });
}
export function addSuggested(): void {
  store.set((s) => ({ ...s, routines: [...s.routines, ...SUGGESTED.filter((x) => !s.routines.some((r) => r.title === x.title)).map((x) => ({ id: uid(), ...x }))] }));
  notify({ kind: 'created', title: 'Suggested checklist added' });
}
export function deleteRoutine(id: string): void { store.set((s) => ({ ...s, routines: s.routines.filter((r) => r.id !== id) })); }
export function addHabit(title: string): void { store.set((s) => ({ ...s, habits: [...s.habits, { id: uid(), title: title.trim().slice(0, 60) }] })); notify({ kind: 'created', title: 'Habit added', body: title.trim().slice(0, 60), log: false }); }
export function deleteHabit(id: string): void { store.set((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) })); }
/** Ticks or unticks a checklist item or habit for one day. */
export function toggleDone(date: string, id: string): void {
  store.set((s) => {
    const cur = s.done[date] ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    return { ...s, done: { ...s.done, [date]: next } };
  });
  notify({ kind: 'tick', title: 'Updated', log: false });
}
export function addTask(title: string, due: string, high: boolean): void {
  store.set((s) => ({ ...s, tasks: [{ id: uid(), title: title.trim().slice(0, 120), due, high, done: false, doneAt: '', createdAt: now() }, ...s.tasks] }));
  notify({ kind: 'created', title: 'Task added', body: title.trim().slice(0, 80), to: '/dashboard/tasks' });
}
export function toggleTask(id: string): void {
  const t = store.get().tasks.find((x) => x.id === id);
  store.set((s) => ({ ...s, tasks: s.tasks.map((x) => (x.id === id ? { ...x, done: !x.done, doneAt: x.done ? '' : now() } : x)) }));
  if (t && !t.done) notify({ kind: 'confirmed', title: 'Task done', body: t.title.slice(0, 80), log: false });
}
export function deleteTask(id: string): void { store.set((s) => ({ ...s, tasks: s.tasks.filter((x) => x.id !== id) })); }
export function clearDoneTasks(): void { store.set((s) => ({ ...s, tasks: s.tasks.filter((x) => !x.done) })); notify({ kind: 'deleted', title: 'Finished tasks cleared' }); }
export function addGoal(g: Omit<Goal, 'id' | 'createdAt'>): void { store.set((s) => ({ ...s, goals: [...s.goals, { ...g, id: uid(), createdAt: now() }] })); notify({ kind: 'created', title: 'Goal added', body: g.title, to: '/dashboard/tasks?tab=goals' }); }
export function setGoalManual(id: string, v: number): void { store.set((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? { ...g, manual: v } : g)) })); }
export function deleteGoal(id: string): void { store.set((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== id) })); }
// yk-eof
