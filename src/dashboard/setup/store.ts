import { useSyncExternalStore } from 'react';
import type { Analysis, AnalysisItem, ConfirmedRecord, DayRecord, DayStatus, Setup, SetupStatus, Settings, StoreState } from './types';
import { DEFAULT_SETTINGS } from './config';
import { notify as announce } from '../notify';

const KEY = 'yk.setup.store.v1';
const MAX_VERSIONS_PER_SETUP = 30;

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
const nowIso = (): string => new Date().toISOString();
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function emptyAnalysis(): Analysis {
  return { bias: '', structure: '', htf: '', ltf: '', news: '', swingHigh: '', swingLow: '', items: {} };
}

function emptyState(): StoreState {
  return { v: 1, days: {}, settings: { ...DEFAULT_SETTINGS }, versions: [], confirmed: [], savedAt: '' };
}

function load(): StoreState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const p = JSON.parse(raw) as Partial<StoreState>;
    if (!p || p.v !== 1 || typeof p.days !== 'object' || p.days === null) throw new Error('shape');
    return {
      v: 1,
      days: p.days as Record<string, DayRecord>,
      settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
      versions: Array.isArray(p.versions) ? p.versions : [],
      confirmed: Array.isArray(p.confirmed) ? p.confirmed : [],
      savedAt: typeof p.savedAt === 'string' ? p.savedAt : '',
    };
  } catch {
    // Never destroy data we could not read: keep a copy before starting fresh.
    try { if (raw) localStorage.setItem(KEY + '.unreadable', raw); } catch { /* ignore */ }
    return emptyState();
  }
}

let state: StoreState = load();
const listeners = new Set<() => void>();
let timer = 0;
let pendingSince = 0;

function notify(): void { listeners.forEach((l) => l()); }

export function flush(): void {
  window.clearTimeout(timer);
  timer = 0;
  pendingSince = 0;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, saveError: undefined }));
    if (state.saveError) { state = { ...state, saveError: false }; notify(); }
  } catch {
    state = { ...state, saveError: true };
    notify();
  }
}

function commit(next: StoreState): void {
  state = { ...next, savedAt: nowIso() };
  notify();
  const t = Date.now();
  if (!pendingSince) pendingSince = t;
  window.clearTimeout(timer);
  // Save after a 0.4 s pause, but never wait longer than 2 s while the user keeps typing.
  timer = window.setTimeout(flush, Math.max(0, Math.min(400, pendingSince + 2000 - t)));
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function getState(): StoreState { return state; }
export function useSetupStore(): StoreState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/* ---------- derived ---------- */

export function dayStatus(day: DayRecord | undefined): DayStatus {
  if (!day) return 'not-started';
  const a = day.analysis;
  const hasAnalysis = a.bias !== '' || a.structure !== '' || a.htf.trim() !== '' || a.ltf.trim() !== '' ||
    a.news.trim() !== '' || Object.values(a.items).some((i) => i.on || i.note.trim() !== '');
  const s = day.setups;
  if (s.length === 0) return hasAnalysis ? 'in-progress' : 'not-started';
  if (s.every((x) => x.status === 'confirmed')) return 'confirmed';
  if (s.every((x) => x.status !== 'draft')) return 'completed';
  return 'in-progress';
}

/* ---------- helpers ---------- */

function mapDay(date: string, fn: (d: DayRecord) => DayRecord): void {
  const cur: DayRecord = state.days[date] ?? { date, analysis: emptyAnalysis(), setups: [], updatedAt: nowIso() };
  const next: DayRecord = { ...fn(cur), updatedAt: nowIso() };
  commit({ ...state, days: { ...state.days, [date]: next } });
}

function withVersion(st: StoreState, date: string, setup: Setup, reason: string): StoreState {
  const mine = st.versions.filter((v) => v.setupId === setup.id);
  const others = st.versions.filter((v) => v.setupId !== setup.id);
  const kept = [...mine, { id: uid(), setupId: setup.id, date, savedAt: nowIso(), reason, data: clone(setup) }].slice(-MAX_VERSIONS_PER_SETUP);
  return { ...st, versions: [...others, ...kept] };
}

function replaceSetup(st: StoreState, date: string, setup: Setup): StoreState {
  const day = st.days[date];
  if (!day) return st;
  const setups = day.setups.map((x) => (x.id === setup.id ? setup : x));
  return { ...st, days: { ...st.days, [date]: { ...day, setups, updatedAt: nowIso() } } };
}

/* ---------- setups ---------- */

export function newSetup(pair: string, timeframe: string): Setup {
  const t = nowIso();
  return {
    id: uid(), pair, direction: 'buy', timeframe,
    entry: '', stopLoss: '', takeProfit: '', riskPct: state.settings.defaultRisk,
    setupType: '', conditions: [], checks: [], review: [], rationale: '', convRate: '',
    attachments: [], status: 'draft', createdAt: t, updatedAt: t, confirmedAt: null,
  };
}

export function addSetup(date: string, pair: string, timeframe: string): string {
  const s = newSetup(pair, timeframe);
  mapDay(date, (d) => ({ ...d, setups: [...d.setups, s] }));
  announce({ kind: 'created', title: 'Setup added: ' + pair, body: timeframe + ' · draft', to: '/dashboard/daily-setup' });
  return s.id;
}

export function updateSetup(date: string, id: string, patch: Partial<Setup>): void {
  const cur = state.days[date]?.setups.find((x) => x.id === id);
  if (!cur || cur.status === 'confirmed') return;
  mapDay(date, (d) => ({ ...d, setups: d.setups.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: nowIso() } : x)) }));
}

export function duplicateSetup(date: string, id: string): string | null {
  const cur = state.days[date]?.setups.find((x) => x.id === id);
  if (!cur) return null;
  const copy: Setup = { ...clone(cur), id: uid(), status: 'draft', attachments: [], review: [], confirmedAt: null, createdAt: nowIso(), updatedAt: nowIso() };
  mapDay(date, (d) => ({ ...d, setups: [...d.setups, copy] }));
  announce({ kind: 'created', title: 'Setup copied: ' + copy.pair, body: 'A new draft was made.', to: '/dashboard/daily-setup' });
  return copy.id;
}

export function deleteSetup(date: string, id: string): void {
  const gone = state.days[date]?.setups.find((x) => x.id === id);
  mapDay(date, (d) => ({ ...d, setups: d.setups.filter((x) => x.id !== id) }));
  commit({ ...state, confirmed: state.confirmed.filter((c) => c.setupId !== id) });
  if (gone) announce({ kind: 'deleted', title: 'Setup deleted: ' + gone.pair, body: gone.timeframe });
}

export function setSetupStatus(date: string, id: string, status: SetupStatus, reason: string): void {
  const day = state.days[date];
  const s = day?.setups.find((x) => x.id === id);
  if (!day || !s) return;
  const t = nowIso();
  const updated: Setup = { ...s, status, updatedAt: t, confirmedAt: status === 'confirmed' ? t : null };
  let next = replaceSetup(state, date, updated);
  next = withVersion(next, date, updated, reason);
  if (status === 'confirmed') {
    const rec: ConfirmedRecord = {
      id: uid(), setupId: id, date, confirmedAt: t, bias: day.analysis.bias, setup: clone(updated), analysisStatus: 'pending',
    };
    next = { ...next, confirmed: [...next.confirmed.filter((c) => c.setupId !== id), rec] };
  } else {
    next = { ...next, confirmed: next.confirmed.filter((c) => c.setupId !== id) };
  }
  commit(next);
  if (status === 'confirmed') announce({ kind: 'confirmed', title: 'Setup confirmed: ' + s.pair, body: 'It now waits for validation in Analysis Perfecta.', to: '/dashboard/analysis-perfecta' });
  else announce({ kind: 'saved', title: 'Setup is now ' + status + ': ' + s.pair, body: reason || '' });
}

export function saveVersion(date: string, id: string, reason: string): void {
  const s = state.days[date]?.setups.find((x) => x.id === id);
  if (!s) return;
  commit(withVersion(state, date, s, reason));
  announce({ kind: 'saved', title: 'Version saved: ' + s.pair, body: reason || 'A copy of this setup was kept.', log: false });
}

export function restoreVersion(versionId: string): void {
  const v = state.versions.find((x) => x.id === versionId);
  if (!v) return;
  const day = state.days[v.date];
  const existing = day?.setups.find((x) => x.id === v.setupId);
  let next = state;
  if (existing) next = withVersion(next, v.date, existing, 'Before restore');
  const restored: Setup = { ...clone(v.data), status: 'draft', confirmedAt: null, updatedAt: nowIso() };
  if (existing) {
    next = replaceSetup(next, v.date, restored);
  } else {
    const base: DayRecord = day ?? { date: v.date, analysis: emptyAnalysis(), setups: [], updatedAt: nowIso() };
    next = { ...next, days: { ...next.days, [v.date]: { ...base, setups: [...base.setups, restored], updatedAt: nowIso() } } };
  }
  next = { ...next, confirmed: next.confirmed.filter((c) => c.setupId !== v.setupId) };
  commit(next);
}

/* ---------- analysis and settings ---------- */

export function updateAnalysis(date: string, patch: Partial<Analysis>): void {
  mapDay(date, (d) => ({ ...d, analysis: { ...d.analysis, ...patch } }));
}

export function updateAnalysisItem(date: string, itemId: string, patch: Partial<AnalysisItem>): void {
  mapDay(date, (d) => {
    const cur = d.analysis.items[itemId] ?? { on: false, note: '' };
    return { ...d, analysis: { ...d.analysis, items: { ...d.analysis.items, [itemId]: { ...cur, ...patch } } } };
  });
}

export function updateSettings(patch: Partial<Settings>): void {
  commit({ ...state, settings: { ...state.settings, ...patch } });
}

export function exportJson(): string {
  return JSON.stringify({ app: 'Yaks Trading Flow', exportedAt: nowIso(), note: 'Screenshots are stored separately on the device and are not included.', data: { ...state, saveError: undefined } }, null, 2);
}
// yk-eof
