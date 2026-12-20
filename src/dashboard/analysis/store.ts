import { useSyncExternalStore } from 'react';
import { supabase } from '../../lib/supabase';
import { parseFile, parseRow } from './types';
import type { AFile, Analysis, FileKind } from './types';

const BUCKET = 'analysis-files';
const LIST_COLS = 'id,title,pair,timeframe,bias,status,accent,starred,cover_file,created_at,updated_at';

export interface AState { items: Analysis[]; covers: Record<string, string>; loaded: boolean; loading: boolean; error: string }
let state: AState = { items: [], covers: {}, loaded: false, loading: false, error: '' };
const subs = new Set<() => void>();
const set = (p: Partial<AState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useAnalyses = (): AState => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);

const why = (e: { message?: string } | null | undefined): string => {
  const m = e?.message ?? 'Something went wrong.';
  if (/relation .* does not exist|schema cache|analysis_items/i.test(m)) return 'The Analysis Center tables are not in your database yet. Run yaks-supabase-v118.sql in the Supabase SQL Editor.';
  if (/row-level security|permission denied|JWT/i.test(m)) return 'Not allowed. Sign in as the admin with two-factor, then try again.';
  return m;
};

export async function loadAll(): Promise<void> {
  set({ loading: true, error: '' });
  const r = await supabase.from('analysis_items').select(LIST_COLS).order('updated_at', { ascending: false }).limit(1000);
  if (r.error) { set({ loading: false, loaded: true, error: why(r.error) }); return; }
  const items = (r.data ?? []).map(parseRow).filter((x): x is Analysis => x !== null);
  const ids = items.map((i) => i.cover_file).filter((x): x is string => x !== null);
  const covers: Record<string, string> = {};
  if (ids.length > 0) {
    const f = await supabase.from('analysis_files').select('id,storage_path').in('id', ids.slice(0, 300));
    (f.data ?? []).forEach((x: { id: string; storage_path: string }) => { covers[x.id] = x.storage_path; });
  }
  set({ items, covers, loading: false, loaded: true, error: '' });
}

export async function getOne(id: string): Promise<Analysis | null> {
  const r = await supabase.from('analysis_items').select('*').eq('id', id).maybeSingle();
  if (r.error) { set({ error: why(r.error) }); return null; }
  return parseRow(r.data);
}

export async function createAnalysis(pair: string, timeframe: string, title: string): Promise<Analysis | null> {
  const r = await supabase.from('analysis_items').insert({ pair, timeframe, title: title.trim() === '' ? pair.slice(0, 3) + '/' + pair.slice(3) + ' analysis' : title.trim().slice(0, 120) }).select('*').single();
  if (r.error) { set({ error: why(r.error) }); return null; }
  const a = parseRow(r.data);
  if (a) set({ items: [a, ...state.items], error: '' });
  return a;
}

type Patch = Partial<Pick<Analysis, 'title' | 'pair' | 'timeframe' | 'bias' | 'status' | 'accent' | 'starred' | 'levels' | 'checklist' | 'notes' | 'markup' | 'cover_file'>>;
export async function saveAnalysis(id: string, patch: Patch): Promise<string> {
  const r = await supabase.from('analysis_items').update(patch).eq('id', id).select('id,updated_at').maybeSingle();
  if (r.error) return why(r.error);
  if (!r.data) return 'Not saved: the analysis was not found.';
  const row = patch as Partial<Analysis>;
  set({ items: state.items.map((i) => (i.id === id ? { ...i, ...(row.title !== undefined ? { title: row.title } : {}), ...(row.pair !== undefined ? { pair: row.pair } : {}), ...(row.timeframe !== undefined ? { timeframe: row.timeframe } : {}), ...(row.bias !== undefined ? { bias: row.bias } : {}), ...(row.status !== undefined ? { status: row.status } : {}), ...(row.accent !== undefined ? { accent: row.accent } : {}), ...(row.starred !== undefined ? { starred: row.starred } : {}), ...(row.cover_file !== undefined ? { cover_file: row.cover_file } : {}), updated_at: (r.data as { updated_at: string }).updated_at } : i)) });
  return '';
}

export async function removeAnalysis(id: string): Promise<string> {
  const files = await listFiles(id);
  if (files.length > 0) await supabase.storage.from(BUCKET).remove(files.map((f) => f.storage_path));
  const r = await supabase.from('analysis_items').delete().eq('id', id);
  if (r.error) return why(r.error);
  set({ items: state.items.filter((i) => i.id !== id) });
  return '';
}

export async function listFiles(analysisId: string): Promise<AFile[]> {
  const r = await supabase.from('analysis_files').select('*').eq('analysis_id', analysisId).order('created_at', { ascending: false }).limit(100);
  return (r.data ?? []).map(parseFile).filter((x): x is AFile => x !== null);
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'text/plain': 'txt' };
export const ALLOWED = Object.keys(EXT);
export const MAX_BYTES = 10 * 1024 * 1024;
const rnd = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function uploadFile(analysisId: string, blob: Blob, name: string, kind: FileKind): Promise<{ file: AFile | null; error: string }> {
  const type = blob.type;
  if (!ALLOWED.includes(type)) return { file: null, error: 'That file type is not allowed. Use an image, a PDF or a text file.' };
  if (blob.size > MAX_BYTES) return { file: null, error: 'That file is over 10 MB.' };
  const u = await supabase.auth.getUser();
  const uid = u.data.user?.id;
  if (!uid) return { file: null, error: 'You are signed out. Sign in again.' };
  const path = uid + '/' + analysisId + '/' + rnd() + '.' + EXT[type];
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false });
  if (up.error) return { file: null, error: why(up.error) };
  const ins = await supabase.from('analysis_files').insert({ analysis_id: analysisId, kind, storage_path: path, file_name: name.slice(0, 160) || 'file', content_type: type, size_bytes: blob.size }).select('*').single();
  if (ins.error) { await supabase.storage.from(BUCKET).remove([path]); return { file: null, error: why(ins.error) }; }
  return { file: parseFile(ins.data), error: '' };
}

export async function removeFile(f: AFile): Promise<string> {
  const r = await supabase.from('analysis_files').delete().eq('id', f.id);
  if (r.error) return why(r.error);
  await supabase.storage.from(BUCKET).remove([f.storage_path]);
  urlCache.delete(f.storage_path); blobCache.delete(f.storage_path);
  return '';
}

const urlCache = new Map<string, { url: string; at: number }>();
export async function signedUrl(path: string): Promise<string> {
  const c = urlCache.get(path);
  if (c && Date.now() - c.at < 50 * 60000) return c.url;
  const r = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (r.error || !r.data) return '';
  urlCache.set(path, { url: r.data.signedUrl, at: Date.now() });
  return r.data.signedUrl;
}
const blobCache = new Map<string, Blob>();
export async function downloadBlob(path: string): Promise<Blob | null> {
  const c = blobCache.get(path);
  if (c) return c;
  const r = await supabase.storage.from(BUCKET).download(path);
  if (r.error || !r.data) return null;
  if (blobCache.size > 12) blobCache.delete(blobCache.keys().next().value as string);
  blobCache.set(path, r.data);
  return r.data;
}
// yk-eof
