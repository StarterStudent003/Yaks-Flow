import { createPersisted } from '../persist';

/** What happens when you tap a news item. Both are on by default and can be switched off. */
interface Tap { v: 1; read: boolean; video: boolean }
const store = createPersisted<Tap>('yk.news.tap.v1', () => ({ v: 1, read: true, video: true }), (raw) => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  return { v: 1, read: r.read !== false, video: r.video !== false };
});
export const useTap = store.use;
export const setTap = (p: Partial<Omit<Tap, 'v'>>): void => { store.set((x) => ({ ...x, ...p })); };
// yk-eof
