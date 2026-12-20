export type Bias = 'bullish' | 'bearish' | 'neutral';
export type Status = 'draft' | 'ready' | 'traded' | 'archived';
export type Accent = 'purple' | 'crimson' | 'aqua' | 'gold' | 'silver' | 'green';
export type LevelKind = 'support' | 'resistance' | 'entry' | 'sl' | 'tp';
export type FileKind = 'screenshot' | 'markup' | 'file' | 'card';

export interface Level { id: string; k: LevelKind; p: string; note: string }
export interface Check { id: string; t: string; d: boolean }
/** Coordinates are 0..1 of the picture, so a drawing fits any screen size. */
export interface Shape { t: 'pen' | 'line' | 'arrow' | 'box' | 'text'; c: string; w: number; pts: [number, number][]; txt?: string }
export interface Markup { base: string; out: string; shapes: Shape[] }

export interface Analysis {
  id: string; title: string; pair: string; timeframe: string; bias: Bias; status: Status; accent: Accent; starred: boolean;
  levels: Level[]; checklist: Check[]; notes: string; markup: Markup; cover_file: string | null; created_at: string; updated_at: string;
}
export interface AFile { id: string; analysis_id: string; kind: FileKind; storage_path: string; file_name: string; content_type: string; size_bytes: number; created_at: string }

export const BIASES: Bias[] = ['bullish', 'bearish', 'neutral'];
export const STATUSES: Status[] = ['draft', 'ready', 'traded', 'archived'];
export const ACCENTS: Accent[] = ['purple', 'crimson', 'aqua', 'gold', 'silver', 'green'];
export const ACCENT_HEX: Record<Accent, string> = { purple: '#7544A8', crimson: '#C8192E', aqua: '#00A3B8', gold: '#C99700', silver: '#8A8FA0', green: '#2E9E6B' };
export const BIAS_HEX: Record<Bias, string> = { bullish: '#2E9E6B', bearish: '#C8192E', neutral: '#8A8FA0' };
export const KIND_LABEL: Record<LevelKind, string> = { support: 'Support', resistance: 'Resistance', entry: 'Entry', sl: 'Stop loss', tp: 'Take profit' };
export const DEFAULT_CHECKS = [
  'The 4-hour and 1-hour trend agree with my bias',
  'Price is at a marked support or resistance',
  'Entry, stop loss and take profit are written down',
  'Reward is at least my minimum risk to reward',
  'No high-impact news in the next 30 minutes',
  'I am inside one of my trading sessions',
  'Risk on this trade is within my rule',
];

const isStr = (v: unknown): v is string => typeof v === 'string';
const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (isStr(v) && (list as readonly string[]).includes(v) ? (v as T) : d);

export function parseRow(r: unknown): Analysis | null {
  if (!rec(r) || !isStr(r.id) || !isStr(r.pair)) return null;
  const levels = (Array.isArray(r.levels) ? r.levels : []).filter(rec).map((x): Level => ({ id: isStr(x.id) ? x.id.slice(0, 20) : Math.random().toString(36).slice(2, 9), k: oneOf(x.k, ['support', 'resistance', 'entry', 'sl', 'tp'] as const, 'support'), p: isStr(x.p) ? x.p.slice(0, 20) : '', note: isStr(x.note) ? x.note.slice(0, 200) : '' }));
  const checklist = (Array.isArray(r.checklist) ? r.checklist : []).filter(rec).map((x): Check => ({ id: isStr(x.id) ? x.id.slice(0, 20) : Math.random().toString(36).slice(2, 9), t: isStr(x.t) ? x.t.slice(0, 200) : '', d: x.d === true }));
  const m = rec(r.markup) ? r.markup : {};
  const shapes = (Array.isArray(m.shapes) ? m.shapes : []).filter(rec).map((s): Shape => ({
    t: oneOf(s.t, ['pen', 'line', 'arrow', 'box', 'text'] as const, 'pen'), c: isStr(s.c) && /^#[0-9a-fA-F]{6}$/.test(s.c) ? s.c : '#C8192E', w: typeof s.w === 'number' ? Math.min(12, Math.max(1, s.w)) : 3,
    pts: (Array.isArray(s.pts) ? s.pts : []).filter((p): p is [number, number] => Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number').slice(0, 2000), txt: isStr(s.txt) ? s.txt.slice(0, 120) : undefined,
  })).filter((s) => s.pts.length > 0).slice(0, 400);
  return {
    id: r.id, title: isStr(r.title) ? r.title : 'Untitled analysis', pair: r.pair, timeframe: isStr(r.timeframe) ? r.timeframe : 'H1',
    bias: oneOf(r.bias, BIASES, 'neutral'), status: oneOf(r.status, STATUSES, 'draft'), accent: oneOf(r.accent, ACCENTS, 'purple'), starred: r.starred === true,
    levels, checklist, notes: isStr(r.notes) ? r.notes : '', markup: { base: isStr(m.base) ? m.base : '', out: isStr(m.out) ? m.out : '', shapes },
    cover_file: isStr(r.cover_file) ? r.cover_file : null, created_at: isStr(r.created_at) ? r.created_at : '', updated_at: isStr(r.updated_at) ? r.updated_at : '',
  };
}
export function parseFile(r: unknown): AFile | null {
  if (!rec(r) || !isStr(r.id) || !isStr(r.storage_path)) return null;
  return { id: r.id, analysis_id: isStr(r.analysis_id) ? r.analysis_id : '', kind: oneOf(r.kind, ['screenshot', 'markup', 'file', 'card'] as const, 'file'), storage_path: r.storage_path,
    file_name: isStr(r.file_name) ? r.file_name : 'file', content_type: isStr(r.content_type) ? r.content_type : 'application/octet-stream', size_bytes: typeof r.size_bytes === 'number' ? r.size_bytes : 0, created_at: isStr(r.created_at) ? r.created_at : '' };
}

/** Risk and reward worked out from the Entry, Stop loss and Take profit rows. */
export function metrics(levels: Level[], pip: number): { dir: 'buy' | 'sell' | null; riskPips: number | null; rewardPips: number | null; rr: number | null; problem: string } {
  const get = (k: LevelKind): number | null => { const x = levels.find((l) => l.k === k && l.p.trim() !== ''); if (!x) return null; const n = Number(x.p.trim().replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
  const e = get('entry'), s = get('sl'), t = get('tp');
  if (e === null || s === null || t === null) return { dir: null, riskPips: null, rewardPips: null, rr: null, problem: '' };
  const dir = t > e ? 'buy' : 'sell';
  if ((dir === 'buy' && !(s < e)) || (dir === 'sell' && !(s > e))) return { dir, riskPips: null, rewardPips: null, rr: null, problem: 'The stop loss must be on the other side of the entry from the take profit.' };
  const risk = Math.abs(e - s) / pip; const reward = Math.abs(t - e) / pip;
  return { dir, riskPips: Math.round(risk * 10) / 10, rewardPips: Math.round(reward * 10) / 10, rr: risk > 0 ? Math.round((reward / risk) * 100) / 100 : null, problem: '' };
}
// yk-eof
