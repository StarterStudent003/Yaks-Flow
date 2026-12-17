import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import './perfecta/perfecta.css';
import './finance/finance.css';
import './sections.css';

export interface TabDef { id: string; label: string; icon: LucideIcon; }

/** The same page frame the other sections use: title, one line, tabs, one panel. */
export function useTab(tabs: readonly TabDef[]): [string, (id: string) => void] {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('tab');
  const tab = tabs.some((t) => t.id === q) ? (q as string) : tabs[0].id;
  const go = (id: string) => { const n = new URLSearchParams(sp); if (id === tabs[0].id) n.delete('tab'); else n.set('tab', id); setSp(n, { replace: true }); };
  return [tab, go];
}

export default function Shell({ title, lead, tabs, tab, onTab, tone = 'purple', children }: {
  title: string; lead: string; tabs: readonly TabDef[]; tab: string; onTab: (id: string) => void; tone?: 'purple' | 'aqua' | 'red'; children: ReactNode;
}) {
  return (
    <div className="yk-page pf-page sx-page">
      <div className="yk-hero yk-stack">
        <h1>{title}</h1>
        <p className="yk-lead">{lead}</p>
      </div>
      <div className="pf-tabs" role="tablist" aria-label={title}>
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => onTab(t.id)}>
              <Icon size={18} aria-hidden="true" /><span>{t.label}</span>
            </button>
          );
        })}
      </div>
      <section className={'yk-panel yk-t-' + tone + ' pf-panel'} role="tabpanel">{children}</section>
    </div>
  );
}

export function Metric({ label, value, tone }: { label: string; value: string; tone?: 'pos' | 'neg' | '' }) {
  return <div><small>{label}</small><strong className={tone === 'pos' ? 'fin-pos' : tone === 'neg' ? 'fin-neg' : ''}>{value}</strong></div>;
}
// yk-eof
