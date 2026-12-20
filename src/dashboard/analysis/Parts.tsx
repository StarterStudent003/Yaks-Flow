import { useEffect, useState } from 'react';
import { signedUrl } from './store';

export function useSigned(path: string | undefined): string {
  const [u, setU] = useState<string>('');
  useEffect(() => {
    let dead = false; setU('');
    if (path) void signedUrl(path).then((x) => { if (!dead) setU(x); });
    return () => { dead = true; };
  }, [path]);
  return u;
}
export function SignedImg({ path, alt, className }: { path: string | undefined; alt: string; className?: string }) {
  const u = useSigned(path);
  return u === '' ? <span className={'ac-ph ' + (className ?? '')} aria-hidden="true" /> : <img className={className} src={u} alt={alt} loading="lazy" decoding="async" draggable={false} />;
}
export const ago = (iso: string): string => {
  const t = Date.parse(iso); if (!Number.isFinite(t)) return '';
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
  const h = Math.round(m / 60); if (h < 24) return h + ' h ago';
  const d = Math.round(h / 24); return d < 30 ? d + ' d ago' : new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
};
export const fmtSize = (n: number): string => (n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
// yk-eof
