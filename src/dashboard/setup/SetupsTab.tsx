import { useState } from 'react';
import { Plus, Settings2 } from 'lucide-react';
import type { DayRecord, Settings } from './types';
import { CURRENCIES } from './config';
import { validateSetup } from './calc';
import { updateSettings } from './store';
import { Field } from './ui';
import SetupEditor from './SetupEditor';
import QuickEntry from './QuickEntry';

interface Props {
  date: string;
  day: DayRecord | undefined;
  settings: Settings;
  selectedId: string | null;
  onPick: (id: string | null) => void;
  onNew: () => void;
}

export default function SetupsTab({ date, day, settings, selectedId, onPick, onNew }: Props) {
  const [open, setOpen] = useState<boolean>(false);
  const setups = day?.setups ?? [];
  const bias = day?.analysis.bias ?? '';
  const sel = setups.find((x) => x.id === selectedId) ?? null;

  return (
    <div className="ds-setups">
      <div className="yk-panel yk-t-silver">
        <div className="yk-panel-head">
          <h2><i className="yk-dot" aria-hidden="true" />Risk settings</h2>
          <button type="button" className="ds-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}><Settings2 size={16} aria-hidden="true" /> {open ? 'Hide' : 'Edit'}</button>
        </div>
        {open ? (
          <div className="ds-form">
            <Field label="Account balance" hint="Recorded by you, not read from a broker"><input className="ds-in" inputMode="decimal" value={settings.balance} onChange={(e) => updateSettings({ balance: e.target.value })} /></Field>
            <Field label="Account currency">
              <select className="ds-in" value={settings.currency} onChange={(e) => updateSettings({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            </Field>
            <Field label="Default risk %"><input className="ds-in" inputMode="decimal" value={settings.defaultRisk} onChange={(e) => updateSettings({ defaultRisk: e.target.value })} /></Field>
            <Field label="Maximum risk %"><input className="ds-in" inputMode="decimal" value={settings.maxRisk} onChange={(e) => updateSettings({ maxRisk: e.target.value })} /></Field>
            <Field label="Minimum risk : reward"><input className="ds-in" inputMode="decimal" value={settings.minRR} onChange={(e) => updateSettings({ minRR: e.target.value })} /></Field>
          </div>
        ) : (
          <p className="ds-muted">{settings.balance ? settings.balance + ' ' + settings.currency : 'Balance not set'} · risk {settings.defaultRisk}% (max {settings.maxRisk}%) · min 1:{settings.minRR}</p>
        )}
      </div>

      <QuickEntry date={date} settings={settings} onCreated={onPick} />
      <div className="ds-split">
        <div className="yk-panel yk-t-aqua ds-list">
          <div className="yk-panel-head">
            <h2><i className="yk-dot" aria-hidden="true" />Setups ({setups.length})</h2>
            <button type="button" className="yk-btn ds-sm" onClick={onNew}><Plus size={16} aria-hidden="true" /> New</button>
          </div>
          {setups.length === 0 ? (
            <div className="yk-empty"><span>No setups for this day</span></div>
          ) : (
            <ul className="ds-cards">
              {setups.map((x) => {
                const v = validateSetup(x, settings, bias);
                return (
                  <li key={x.id}>
                    <button type="button" className={'ds-card' + (x.id === selectedId ? ' is-sel' : '')} onClick={() => onPick(x.id)} aria-pressed={x.id === selectedId}>
                      <span className="ds-card-top"><strong>{x.pair.slice(0, 3) + '/' + x.pair.slice(3)}</strong><span className={'ds-dir d-' + x.direction}>{x.direction}</span></span>
                      <span className="ds-muted">{x.timeframe}{x.setupType ? ' · ' + x.setupType : ''}</span>
                      <span className="ds-card-bot">
                        <span>{v.metrics.rr !== null ? '1 : ' + v.metrics.rr.toFixed(2) : 'No R:R yet'}</span>
                        <span className={'ds-status s-' + (x.status === 'draft' ? 'in-progress' : x.status)}>{x.status === 'draft' ? 'Draft' : x.status === 'completed' ? 'Completed' : 'Confirmed'}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="ds-edwrap">
          {sel ? <SetupEditor key={sel.id} date={date} setup={sel} settings={settings} bias={bias} onPick={onPick} /> : (
            <div className="yk-panel yk-t-purple"><div className="yk-empty"><span>{setups.length ? 'Select a setup to edit it' : 'Create your first setup for this day'}</span></div></div>
          )}
        </div>
      </div>
    </div>
  );
}
// yk-eof
