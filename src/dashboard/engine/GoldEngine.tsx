import { useState } from 'react';
import { createPersisted } from '../persist';
import { uid } from '../setup/store';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, Radar, Wand2 } from 'lucide-react';
import { Pill, Seg } from '../kit';
import { useNewsCache } from '../news/feed';
import { lotSize, num, pipValuePerLot } from '../setup/calc';
import { todayKey } from '../setup/dates';
import { addSetup, updateSetup, useSetupStore } from '../setup/store';
import { priceText } from '../lastoption/check';
import { analyse } from './analyse';
import type { Analysis } from './analyse';
import { FeedError, loadGold } from './feed';
import { record, settle } from './live';
import type { LiveRec } from './live';
import { pipsBetween } from '../setup/calc';
import '../lastoption/lastoption.css';

const TF_LABEL: Record<string, string> = { '5m': 'M5', '15m': 'M15', '30m': 'M30', '1h': 'H1' };
const SPREAD = 0.3;
type Win = '0.55' | '0.6' | '0.65' | '0.7';

const logStore = createPersisted<{ v: 1; log: LiveRec[] }>('yk.engine.log.v1', () => ({ v: 1, log: [] }), (raw) => {
  if (typeof raw !== 'object' || raw === null || !Array.isArray((raw as { log?: unknown }).log)) return null;
  const log = ((raw as { log: unknown[] }).log).filter((x): x is LiveRec => typeof x === 'object' && x !== null && typeof (x as LiveRec).id === 'string' && typeof (x as LiveRec).entry === 'number' && typeof (x as LiveRec).sl === 'number' && typeof (x as LiveRec).tp === 'number' && typeof (x as LiveRec).time === 'number' && ['open', 'win', 'loss', 'expired'].includes((x as LiveRec).status));
  return { v: 1, log: log.slice(-200) };
});
const pct = (v: number): string => Math.round(v * 100) + '%';
const px = (v: number | null): string => (v === null ? '-' : v.toFixed(2));

export default function GoldEngine() {
  const nav = useNavigate();
  const { settings } = useSetupStore();
  const news = useNewsCache();
  const [minWin, setMinWin] = useState<Win>('0.6');
  const [busy, setBusy] = useState<string>('');
  const [err, setErr] = useState<string>('');
  const [guide, setGuide] = useState<boolean>(false);
  const [a, setA] = useState<Analysis | null>(null);
  const [src, setSrc] = useState<string>('');
  const [done, setDone] = useState<boolean>(false);
  const live = record(logStore.use().log);

  const run = async () => {
    setBusy('Starting...'); setErr(''); setGuide(false); setA(null); setDone(false);
    try {
      const { raw, source } = await loadGold(setBusy);
      setBusy('Testing the rules on history...');
      await new Promise((r) => setTimeout(r, 30));
      const res = analyse(raw, news.events.map((e) => ({ title: e.title, currency: e.currency, at: e.at, impact: e.impact })), Date.now(), { minWin: Number(minWin), spread: SPREAD });
      // Count the engine's own past signals using the real prices that came after them.
      const now = Date.now();
      logStore.set((st) => {
        let log = st.log.map((r) => settle(r, raw.m5, now, SPREAD));
        const sg = res.ok ? res.signal : null;
        if (sg && !log.some((r) => r.side === sg.side && Math.abs(r.entry - sg.entry) < 1.5 && now - r.time < 3600000)) {
          log = [...log, { id: uid(), time: now, side: sg.side, entry: sg.entry, sl: sg.sl, tp: sg.tp, tf: res.best?.cfg.tf ?? '', status: 'open' as const }];
        }
        return { v: 1, log: log.slice(-200) };
      });
      setA(res); setSrc(source);
    } catch (e) {
      const code = e instanceof FeedError ? e.code : 'offline';
      const detail = e instanceof FeedError ? e.detail : '';
      if (code === 'not-deployed') { setErr('The gold price service is not switched on yet. It needs one function added in Supabase (about 3 minutes).'); setGuide(true); }
      else if (code === 'not-allowed') setErr('Details: ' + detail + '. This needs the administrator account with two-factor done. Sign in again and complete the code.');
      else if (code === 'no-data') setErr('No gold prices came back from the free sources. Try again in a few minutes. If the market is closed (weekend) this is normal.');
      else if (code === 'blocked') { setErr('The app reached Supabase but the function refused or could not be called. Details: ' + detail + '. Fix: in Supabase open the function gold-candles, then Settings, and switch OFF "Verify JWT" (the function checks you itself). Also check the name is exactly gold-candles.'); }
      else setErr('Could not reach the price service. Check your internet and try again. Details: ' + detail);
    }
    setBusy('');
  };

  const s = a?.ok ? a.signal : null;
  let lots = '';
  let riskPips = 0; let rr = 0;
  if (s) {
    riskPips = pipsBetween(s.entry, s.sl, 'XAUUSD');
    rr = Math.round((Math.abs(s.tp - s.entry) / Math.abs(s.entry - s.sl)) * 100) / 100;
    const bal = num(settings.balance); const rp = num(settings.defaultRisk);
    const pv = pipValuePerLot('XAUUSD', settings.currency, s.entry, null);
    if (bal && rp && pv && riskPips > 0) lots = String(lotSize((bal * rp) / 100, riskPips, pv));
  }
  const apply = () => {
    if (!s || !a?.best) return;
    const date = todayKey();
    const id = addSetup(date, 'XAUUSD', TF_LABEL[a.best.cfg.tf] ?? 'M15');
    updateSetup(date, id, {
      direction: s.side, entry: priceText(s.entry, 'XAUUSD'), stopLoss: priceText(s.sl, 'XAUUSD'), takeProfit: priceText(s.tp, 'XAUUSD'),
      rationale: ('Gold engine. ' + s.reasons.join('. ') + '. Unseen-history win rate ' + pct(a.best.test.winRate) + ' over ' + a.best.test.trades + ' trades. Check the price on your broker chart first.').slice(0, 700),
    });
    setDone(true);
    nav('/dashboard/daily-setup');
  };

  return (
    <div className="lo-wrap yk-stack">
      <p className="yk-lead">Gold only. The engine reads real XAUUSD candles on the 1, 5, 15, 30 minute, 1 hour and 4 hour charts, tests its own rules on past gold prices, and only suggests a trade when those rules earned your win rate on prices they had never seen.</p>
      <div className="yk-bar lo-bar">
        <div className="lo-minwin">
          <span className="yk-flabel">Minimum win rate</span>
          <Seg<Win> label="Minimum win rate" value={minWin} onChange={setMinWin} options={[{ value: '0.55', label: '55%' }, { value: '0.6', label: '60%' }, { value: '0.65', label: '65%' }, { value: '0.7', label: '70%' }]} />
        </div>
        <button type="button" className="yk-btn" disabled={busy !== ''} onClick={() => void run()}>
          {busy ? <><Loader2 size={17} className="lo-spin" aria-hidden="true" /> {busy}</> : <><Radar size={17} aria-hidden="true" /> Analyse gold now</>}
        </button>
      </div>
      {err && <div className="lo-note is-bad" role="alert">{err}</div>}
      {guide && (
        <div className="lo-guide">
          <strong>One-time setup in Supabase</strong>
          <ol>
            <li><strong>Edge Functions</strong>, <strong>Deploy a new function</strong>, name it <code>gold-candles</code>, paste the contents of <code>gold-candles-function.ts</code>, deploy.</li>
            <li>No key is needed. Come back here and press Analyse gold now again.</li>
          </ol>
        </div>
      )}

      {a && (
        <div className={'lo-card' + (a.ok ? '' : ' is-off')}>
          <div className="lo-head">
            <Pill tone={a.ok ? 'ok' : 'warn'}>{a.ok && s ? (s.side === 'buy' ? 'Buy idea' : 'Sell idea') : 'No trade now'}</Pill>
            <strong>XAUUSD{a.price !== null ? ' · ' + a.price.toFixed(2) : ''}</strong>
            {a.best && <small className="lo-left">Rules: {a.best.cfg.tf} entries, {a.best.cfg.rr}x target</small>}
          </div>
          {a.ok && s && (
            <>
              <dl className="lo-grid">
                <div><dt>Entry</dt><dd>{priceText(s.entry, 'XAUUSD')}</dd></div>
                <div><dt>Stop loss</dt><dd>{priceText(s.sl, 'XAUUSD')}</dd></div>
                <div><dt>Target</dt><dd>{priceText(s.tp, 'XAUUSD')}</dd></div>
                <div><dt>Risk</dt><dd>{riskPips} pips</dd></div>
                <div><dt>Reward to risk</dt><dd>{rr}</dd></div>
                <div><dt>Lots</dt><dd>{lots || 'Add balance in Settings'}</dd></div>
              </dl>
              <ul className="lo-why-list">{s.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              <button type="button" className="yk-btn lo-apply" disabled={done} onClick={apply}>
                {done ? <><CheckCircle2 size={17} aria-hidden="true" /> Added to Daily Setup</> : <><Wand2 size={17} aria-hidden="true" /> Apply to Daily Setup</>}
              </button>
            </>
          )}
          {!a.ok && a.why.map((w) => <div key={w} className="lo-note">{w}</div>)}
          {a.news.text && !a.news.block && <div className="lo-note">{a.news.text}</div>}
          {!a.ok && a.best && a.zone && (
            <div className="lo-note">Watch zone on the {a.best.cfg.tf} chart: the fast average is near {px(a.zone.fast)} and the slow average near {px(a.zone.slow)}. The engine looks for gold to pull back there and turn with the trend.</div>
          )}

          {a.best && (
            <div className="lo-edge">
              <strong>How these rules did on history ({a.days} days of gold)</strong>
              <dl className="lo-grid">
                <div><dt>Practice period</dt><dd>{pct(a.best.train.winRate)}</dd><small>{a.best.train.trades} trades</small></div>
                <div><dt>Unseen period</dt><dd>{pct(a.best.test.winRate)}</dd><small>{a.best.test.trades} trades</small></div>
                <div><dt>Average result</dt><dd>{a.best.test.avgR.toFixed(2)}R</dd><small>per trade, after spread</small></div>
                <div><dt>Worst losing run</dt><dd>{a.best.test.maxDD.toFixed(1)}R</dd><small>unseen period</small></div>
              </dl>
              <small className="lo-left">Few trades means the number can be luck. The engine says so and stays out when the sample is too small.</small>
            </div>
          )}

          <div className="lo-edge">
            <strong>Live record (signals this app really gave you)</strong>
            {live.wins + live.losses + live.open === 0
              ? <small className="lo-left">Nothing yet. Each trade idea is saved here and settled later using the real prices that followed.</small>
              : <dl className="lo-grid">
                <div><dt>Won</dt><dd>{live.wins}</dd></div>
                <div><dt>Lost</dt><dd>{live.losses}</dd></div>
                <div><dt>Still open</dt><dd>{live.open}</dd></div>
                <div><dt>Live win rate</dt><dd>{live.wins + live.losses > 0 ? pct(live.rate) : '-'}</dd></div>
              </dl>}
          </div>

          <div className="lo-tf" role="table" aria-label="Timeframes">
            <div className="lo-tf-r lo-tf-h" role="row"><span>Chart</span><span>Trend</span><span>RSI</span><span>Support</span><span>Resistance</span></div>
            {a.tfs.map((r) => (
              <div key={r.tf} className="lo-tf-r" role="row">
                <span>{r.tf}</span>
                <span className={'lo-tr is-' + r.trend}>{r.trend === 'up' ? 'Up' : r.trend === 'down' ? 'Down' : 'Sideways'}</span>
                <span>{Number.isFinite(r.rsi) ? r.rsi.toFixed(0) : '-'}</span>
                <span>{px(r.support)}</span>
                <span>{px(r.resistance)}</span>
              </div>
            ))}
          </div>
          <small className="lo-foot">Prices come from a free feed ({src || 'unknown'}) and can differ a little from your broker, so compare with your own chart. Past results do not guarantee future results. Nothing is placed for you.</small>
        </div>
      )}
    </div>
  );
}
// yk-eof
