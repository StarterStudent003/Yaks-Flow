import { useSearchParams } from 'react-router-dom';
import { AppWindow, ArrowLeftRight, FileText, Landmark, LayoutGrid, TrendingUp, UserRound } from 'lucide-react';
import OverviewTab from './OverviewTab';
import InternalTab from './InternalTab';
import ExternalTab from './ExternalTab';
import TransactionsTab from './TransactionsTab';
import StatementsTab from './StatementsTab';
import BanksTab from './BanksTab';
import AppsTab from '../apps/AppsTab';
import '../perfecta/perfecta.css';
import './finance.css';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'internal', label: 'Internal', icon: TrendingUp },
  { id: 'external', label: 'External', icon: UserRound },
  { id: 'transactions', label: 'Entries', icon: ArrowLeftRight },
  { id: 'banks', label: 'Banks', icon: Landmark },
  { id: 'apps', label: 'Apps', icon: AppWindow },
  { id: 'statements', label: 'Statements', icon: FileText },
] as const;
type TabId = typeof TABS[number]['id'];

export default function FinancePage() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('tab');
  const tab: TabId = TABS.some((t) => t.id === q) ? (q as TabId) : 'overview';
  const go = (id: string) => setSp(id === 'overview' ? {} : { tab: id }, { replace: true });
  return (
    <div className="yk-page pf-page fin-page">
      <div className="yk-hero yk-stack">
        <h1>Finance</h1>
        <p className="yk-lead">Trading capital and personal money, kept separate.</p>
      </div>
      <div className="pf-tabs" role="tablist" aria-label="Finance">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => go(t.id)}>
              <Icon size={18} aria-hidden="true" /><span>{t.label}</span>
            </button>
          );
        })}
      </div>
      <section className="yk-panel yk-t-purple pf-panel" role="tabpanel">
        {tab === 'overview' && <OverviewTab go={go} />}
        {tab === 'internal' && <InternalTab />}
        {tab === 'external' && <ExternalTab />}
        {tab === 'transactions' && <TransactionsTab />}
        {tab === 'banks' && <BanksTab />}
        {tab === 'apps' && <AppsTab />}
        {tab === 'statements' && <StatementsTab />}
      </section>
    </div>
  );
}
// yk-eof
