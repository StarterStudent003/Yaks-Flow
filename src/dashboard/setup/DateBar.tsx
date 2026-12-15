import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import type { StoreState } from './types';
import { STATUS_LABEL } from './config';
import { dayNum, longLabel, monthGrid, shortDay, stepTradingDay, todayKey, weekDays, isWeekend } from './dates';
import { dayStatus, exportJson } from './store';

interface Props { date: string; onDate: (d: string) => void; store: StoreState; }

function download(): void {
  const blob = new Blob([exportJson()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'yaks-setups-' + todayKey() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function savedLabel(iso: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function DateBar({ date, onDate, store }: Props) {
  const [month, setMonth] = useState<boolean>(false);
  const status = dayStatus(store.days[date]);
  const today = todayKey();
  const week = weekDays(date);
  const grid = monthGrid(date);

  return (
    <section className="yk-panel yk-t-purple ds-bar" aria-label="Trading day">
      <div className="ds-bar-top">
        <div className="ds-nav">
          <button type="button" className="yk-iconbtn" onClick={() => onDate(stepTradingDay(date, -1))} aria-label="Previous trading day"><ChevronLeft size={20} aria-hidden="true" /></button>
          <div className="ds-date">
            <h2>{longLabel(date)}</h2>
            <span className={'ds-status s-' + status}>{STATUS_LABEL[status]}</span>
          </div>
          <button type="button" className="yk-iconbtn" onClick={() => onDate(stepTradingDay(date, 1))} aria-label="Next trading day"><ChevronRight size={20} aria-hidden="true" /></button>
        </div>
        <div className="ds-bar-actions">
          {store.saveError
            ? <span className="ds-save is-bad" role="alert">Could not save. Storage is full.</span>
            : store.savedAt && <span className="ds-save">Saved {savedLabel(store.savedAt)} on this device</span>}
          <button type="button" className="ds-btn" onClick={() => onDate(today)} disabled={date === today}>Today</button>
          <button type="button" className={'ds-btn' + (month ? ' is-on' : '')} onClick={() => setMonth((m) => !m)} aria-expanded={month}><CalendarDays size={16} aria-hidden="true" /> Calendar</button>
          <button type="button" className="ds-btn" onClick={download} aria-label="Export all setups"><Download size={16} aria-hidden="true" /><span className="ds-hide-s">Export</span></button>
        </div>
      </div>

      <div className="ds-week" role="group" aria-label="This week">
        {week.map((k) => {
          const st = dayStatus(store.days[k]);
          const count = store.days[k]?.setups.length ?? 0;
          return (
            <button key={k} type="button" className={'ds-wd' + (k === date ? ' is-sel' : '') + (k === today ? ' is-today' : '')} onClick={() => onDate(k)}
              aria-label={longLabel(k) + ', ' + STATUS_LABEL[st]} aria-pressed={k === date}>
              <span className="ds-wd-n">{shortDay(k)}</span>
              <strong>{dayNum(k)}</strong>
              <i className={'ds-dot s-' + st} aria-hidden="true" />
              <span className="ds-wd-c">{count > 0 ? count + (count === 1 ? ' setup' : ' setups') : ' '}</span>
            </button>
          );
        })}
      </div>

      {month && (
        <div className="ds-month">
          <div className="ds-month-head">{grid.label}</div>
          <div className="ds-month-grid" role="grid">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="ds-mh">{d}</span>)}
            {grid.cells.map((k, i) => k === null ? <span key={'b' + i} /> : (
              <button key={k} type="button" className={'ds-md' + (k === date ? ' is-sel' : '') + (isWeekend(k) ? ' is-we' : '')}
                onClick={() => { onDate(k); setMonth(false); }} aria-label={longLabel(k) + ', ' + STATUS_LABEL[dayStatus(store.days[k])]}>
                {dayNum(k)}
                <i className={'ds-dot s-' + dayStatus(store.days[k])} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
// yk-eof
