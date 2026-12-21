// Gives the sign-in card a gentle 3D tilt that follows the finger or mouse.
// It only sets two CSS numbers on the card; it never reads or changes what is typed.
export function installTilt(): () => void {
  if (typeof window === 'undefined') return () => {};
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return () => {};
  let raf = 0;
  const find = () => document.querySelector<HTMLElement>('.auth-viewport:not(.mt-login) > .auth-card');
  const apply = (tx: number, ty: number, gx: number, gy: number) => {
    window.cancelAnimationFrame(raf);
    raf = window.requestAnimationFrame(() => {
      const c = find();
      if (!c) return;
      c.style.setProperty('--tx', tx.toFixed(3));
      c.style.setProperty('--ty', ty.toFixed(3));
      c.style.setProperty('--gx', gx.toFixed(1) + '%');
      c.style.setProperty('--gy', gy.toFixed(1) + '%');
    });
  };
  const move = (e: PointerEvent) => {
    if (document.documentElement.getAttribute('data-yk-ui-animations') === 'off') return;
    const c = find();
    if (!c) return;
    const k = e.pointerType === 'touch' ? 0.55 : 1;
    const r = c.getBoundingClientRect();
    const tx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2)) * k;
    const ty = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.5) * 2)) * k;
    const gx = Math.max(0, Math.min(100, ((e.clientX - r.left) / Math.max(1, r.width)) * 100));
    const gy = Math.max(0, Math.min(100, ((e.clientY - r.top) / Math.max(1, r.height)) * 100));
    apply(tx, ty, gx, gy);
  };
  const rest = () => apply(0, 0, 28, 0);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', rest, { passive: true });
  window.addEventListener('pointercancel', rest, { passive: true });
  document.addEventListener('pointerleave', rest, { passive: true });
  return () => {
    window.cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', rest);
    window.removeEventListener('pointercancel', rest);
    document.removeEventListener('pointerleave', rest);
  };
}
// yk-eof
