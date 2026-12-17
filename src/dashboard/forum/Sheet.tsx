import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export default function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fm-sheetwrap">
      <div className="fm-scrim" onClick={onClose} />
      <div className={'fm-sheet' + (wide ? ' is-wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="fm-sheethead"><b>{title}</b><button type="button" className="fm-ic" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        <div className="fm-sheetbody">{children}</div>
      </div>
    </div>
  );
}
// yk-eof
