const BAD = /2FA TOTP SECURITY|256-bit|Algorithmic trading flow/i;
const EMAIL = 'admin@yaks.com';
const SEL = 'input[type="email"],input[name="email"],input[autocomplete="email"],input[id*="email" i]';
function cleanup(): void {
  if (document.querySelector('.st, .cx')) return;
  if (location.pathname.indexOf("/dashboard") === 0 || location.pathname.indexOf("/maintainer") === 0) return;
  document.querySelectorAll<HTMLElement>('body *').forEach((el) => {
    if (el.childElementCount === 0 && BAD.test(el.textContent || '')) {
      const p = el.parentElement;
      const same = p && p.tagName !== 'FORM' && (p.textContent || '').trim() === (el.textContent || '').trim();
      (same ? p : el)!.style.display = 'none';
    }
  });
  const f = document.querySelector('form') || document.querySelector('input');
  let a = f ? f.parentElement : null;
  while (a && a !== document.body) {
    if (parseFloat(getComputedStyle(a).borderTopLeftRadius) >= 20) { a.classList.add('yk-card'); break; }
    a = a.parentElement;
  }
  const inp = document.querySelector<HTMLInputElement>(SEL);
  if (inp && !inp.dataset.ykFilled) {
    inp.dataset.ykFilled = '1';
    if (!inp.value) {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      set?.call(inp, EMAIL);
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
}
let t = 0;
new MutationObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(cleanup); })
  .observe(document.documentElement, { childList: true, subtree: true });
cleanup();
export {};
// END YK
