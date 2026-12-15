import { useState } from 'react';
import './setup.css';
import { todayKey } from './dates';
import { addSetup, useSetupStore } from './store';
import type { ChartStyle } from './ChartWorkspace';
import ChartWorkspace from './ChartWorkspace';
import AnalysisPanel from './AnalysisPanel';
import SetupsTab from './SetupsTab';
import ReviewPanel from './ReviewPanel';
import DateBar from './DateBar';
import { emptyAnalysis } from './store';

type Tab = 'chart' | 'analysis' | 'setups' | 'confirm';
const TABS: { id: Tab; label: string }[] = [
  { id: 'chart', label: 'Chart' },
  { id: 'analysis', label: 'Analysis' },
  { id: 'setups', label: 'Setups' },
  { id: 'confirm', label: 'Confirm' },
];

const DATE_KEY = 'yk.setup.date';

function startDate(): string {
  try {
    const v = sessionStorage.getItem(DATE_KEY);
    if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  } catch { /* ignore */ }
  return todayKey();
}

export default function DailySetupPage() {
  const store = useSetupStore();
  const [date, setDate] = useState<string>(startDate);
  const [tab, setTab] = useState<Tab>('chart');
  const [pair, setPair] = useState<string>('EURUSD');
  const [tf, setTf] = useState<string>('H1');
  const [style, setStyle] = useState<ChartStyle>('1');
  const [picked, setPicked] = useState<string | null>(null);

  const day = store.days[date];
  const setups = day?.setups ?? [];
  const selected = setups.find((x) => x.id === picked) ?? null;
  const confirmedCount = setups.filter((x) => x.status === 'confirmed').length;

  const changeDate = (d: string) => {
    setDate(d);
    setPicked(null);
    try { sessionStorage.setItem(DATE_KEY, d); } catch { /* ignore */ }
  };

  const pick = (id: string | null) => {
    setPicked(id);
    const s = setups.find((x) => x.id === id);
    if (s) { setPair(s.pair); setTf(s.timeframe); }
  };

  const create = (p: string, t: string) => {
    const id = addSetup(date, p, t);
    setPicked(id);
    setTab('setups');
  };

  return (
    <div className="yk-page ds-page">
      <DateBar date={date} onDate={changeDate} store={store} />

      <div className="ds-tabs" role="tablist" aria-label="Daily setup sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'setups' && setups.length > 0 && <em>{setups.length}</em>}
            {t.id === 'confirm' && confirmedCount > 0 && <em>{confirmedCount}</em>}
          </button>
        ))}
      </div>

      {tab === 'chart' && (
        <ChartWorkspace pair={pair} tf={tf} style={style} onPair={setPair} onTf={setTf} onStyle={setStyle}
          setup={selected} settings={store.settings} bias={day?.analysis.bias ?? ''} onNewSetup={() => create(pair, tf)} />
      )}
      {tab === 'analysis' && <AnalysisPanel date={date} analysis={day?.analysis ?? emptyAnalysis()} />}
      {tab === 'setups' && (
        <SetupsTab date={date} day={day} settings={store.settings} selectedId={picked} onPick={pick} onNew={() => create(pair, tf)} />
      )}
      {tab === 'confirm' && <ReviewPanel date={date} day={day} settings={store.settings} />}
    </div>
  );
}
// yk-eof
