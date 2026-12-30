/** Warms a page's code when the visitor points at its link, so the click feels instant. */
const LOADERS: Record<string, () => Promise<unknown>> = {
  '/': () => import('./SiteHome'),
  '/traders': () => import('./Pages'), '/markets': () => import('./Pages'), '/news': () => import('./Pages'), '/contact': () => import('./Pages'),
  '/learn': () => import('./Learn'), '/tools': () => import('./Tools'), '/updates': () => import('./FeedPage'), '/course': () => import('./CoursePage'),
};
const done = new Set<string>();
function warm(a: Element | null): void {
  const link = a?.closest?.('a[href^="/"]') as HTMLAnchorElement | null;
  if (!link) return;
  const path = link.pathname.replace(/\/$/, '') || '/';
  const go = LOADERS[path];
  if (!go || done.has(path)) return;
  done.add(path);
  try { void go().catch(() => done.delete(path)); } catch { done.delete(path); }
}
export function startPrefetch(): () => void {
  const over = (e: Event): void => warm(e.target as Element);
  document.addEventListener('pointerover', over, { passive: true });
  document.addEventListener('touchstart', over, { passive: true });
  document.addEventListener('focusin', over);
  return () => { document.removeEventListener('pointerover', over); document.removeEventListener('touchstart', over); document.removeEventListener('focusin', over); };
}
// yk-eof
