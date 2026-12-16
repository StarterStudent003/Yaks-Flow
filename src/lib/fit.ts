// YAKS FIT v1.0.2 - reads the real screen size and tells the stylesheet about it.
// It only sets attributes and CSS variables on <html>. It never touches your components.
const root = document.documentElement;

let lastW = 0;
let baseH = 0;
let frame = 0;

function sizeClass(w: number): string {
  if (w <= 340) return 'xs';
  if (w <= 389) return 'sm';
  if (w <= 479) return 'md';
  if (w <= 760) return 'lg';
  if (w <= 1100) return 'tablet';
  return 'desktop';
}

function measure(): void {
  const w = Math.round(window.innerWidth);
  const h = Math.round(window.innerHeight);
  // The keyboard makes the height smaller. Remember the tallest height seen at this width
  // so the whole app does not shrink every time the keyboard opens.
  if (w !== lastW) { lastW = w; baseH = h; } else if (h > baseH) { baseH = h; }

  const scale = Math.max(0.8, Math.min(1, w / 390, baseH / 700));
  root.setAttribute('data-yk-size', sizeClass(w));
  root.setAttribute('data-yk-orient', w > h ? 'landscape' : 'portrait');
  if (baseH <= 480) root.setAttribute('data-yk-short', '1'); else root.removeAttribute('data-yk-short');
  root.style.setProperty('--yk-scale', scale.toFixed(3));
  root.style.setProperty('--yk-vh', (h / 100).toFixed(2) + 'px');
  root.style.setProperty('--yk-vw', (w / 100).toFixed(2) + 'px');
}

function schedule(): void {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(measure);
}

measure();
window.addEventListener('resize', schedule);
window.addEventListener('orientationchange', () => { schedule(); window.setTimeout(measure, 350); });

// On the login screens, bring the field you tap into view above the keyboard.
document.addEventListener('focusin', (e: FocusEvent) => {
  const t = e.target as HTMLElement | null;
  if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || !t.closest('.auth-viewport')) return;
  window.setTimeout(() => {
    try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* ignore */ }
  }, 320);
});

export {};
// yk-fit-eof
