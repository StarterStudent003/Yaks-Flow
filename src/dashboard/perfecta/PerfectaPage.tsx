import { useSearchParams } from 'react-router-dom';
import { Building2, FileText, Landmark, ListChecks, ScanSearch, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { autoValidateNew } from './autoValidate';
import ValidateTab from './ValidateTab';
import ReportsTab from './ReportsTab';
import BrokersTab from './BrokersTab';
import PropTab from './PropTab';
import RulesTab from './RulesTab';
import LastOptionTab from '../lastoption/LastOptionTab';
import './perfecta.css';

const TABS = [
  { id: 'validate', label: 'Validate', icon: ShieldCheck },
  { id: 'last', label: 'Last option', icon: ScanSearch },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'brokers', label: 'Brokers', icon: Landmark },
  { id: 'prop', label: 'Prop firms', icon: Building2 },
  { id: 'rules', label: 'Rules', icon: ListChecks },
] as const;
type TabId = typeof TABS[number]['id'];

export default function PerfectaPage() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('tab');
  const tab: TabId = TABS.some((t) => t.id === q) ? (q as TabId) : 'validate';
  useEffect(() => { autoValidateNew(); }, []);
  return (
    <div className="yk-page pf-page">
      <div className="yk-hero yk-stack">
        <h1>Analysis Perfecta</h1>
        <p className="yk-lead">Validate every setup against your rules, and keep brokers and prop accounts in one place.</p>
      </div>
      <div className="pf-tabs" role="tablist" aria-label="Analysis Perfecta">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''}
              onClick={() => setSp(t.id === 'validate' ? {} : { tab: t.id }, { replace: true })}>
              <Icon size={18} aria-hidden="true" /><span>{t.label}</span>
            </button>
          );
        })}
      </div>
      <section className="yk-panel yk-t-aqua pf-panel" role="tabpanel">
        {tab === 'validate' && <ValidateTab />}
        {tab === 'last' && <LastOptionTab />}
        {tab === 'reports' && <ReportsTab />}
        {tab === 'brokers' && <BrokersTab />}
        {tab === 'prop' && <PropTab />}
        {tab === 'rules' && <RulesTab />}
      </section>
    </div>
  );
}
// yk-eof
