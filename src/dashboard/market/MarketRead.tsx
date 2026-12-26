import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { DISCLAIMER, HOW_TO, callsFor, hasUsdPair, readHeadline, scenariosFor } from './read';
import type { PairCall, Stance } from './read';
import './market.css';

function Calls({ calls }: { calls: PairCall[] }) {
  if (calls.length === 0) return <p className="mr-none">No clear call from this alone.</p>;
  return (
    <ul className="mr-calls">
      {calls.map((c) => (
        <li key={c.pair} className={'mr-call is-' + c.side.toLowerCase()}>
          {c.side === 'BUY' ? <ArrowUpRight size={15} aria-hidden="true" /> : <ArrowDownRight size={15} aria-hidden="true" />}
          <b>{c.side}</b> {c.pair}
        </li>
      ))}
    </ul>
  );
}

const STANCE_TEXT: Record<Stance, string> = { strong: 'Leans stronger', weak: 'Leans weaker', unclear: 'Not clear yet' };

function Footer() {
  return (
    <>
      <details className="mr-how"><summary>How to act on it safely</summary><ul>{HOW_TO.map((h) => <li key={h}>{h}</li>)}</ul></details>
      <p className="mr-disc"><Info size={13} aria-hidden="true" /> {DISCLAIMER}</p>
    </>
  );
}

/** A central bank headline, explained in plain words with the USD pairs it usually touches. */
export function HeadlineRead({ title, currency }: { title: string; currency: string }) {
  const r = readHeadline(title, currency);
  return (
    <section className="mr" aria-label="What this means">
      <h2>What this means</h2>
      {r.term && <p><b>{r.term.name}.</b> {r.term.what}</p>}
      {r.term && <p className="mr-why">{r.term.why}</p>}
      <div className={'mr-stance is-' + r.stance}><span>{STANCE_TEXT[r.stance]}</span> <small>{currency}</small></div>
      <p>{r.summary}</p>
      {hasUsdPair(currency) ? <Calls calls={r.calls} /> : <p className="mr-none">{currency} has no direct USD pair here.</p>}
      <Footer />
    </section>
  );
}

/** A calendar event, before it is released: what each result usually means. */
export function EventRead({ title, currency, forecast }: { title: string; currency: string; forecast: string }) {
  const s = scenariosFor(title, currency, forecast);
  if (!s.term) return null;
  return (
    <details className="mr mr-ev">
      <summary>What this means and what to watch</summary>
      <p><b>{s.term.name}.</b> {s.term.what}</p>
      <p className="mr-why">{s.term.why}</p>
      {hasUsdPair(currency) && s.list.map((x) => (
        <div key={x.label} className={'mr-sc is-' + x.stance}>
          <b>{x.label}</b>
          <span>{x.text}</span>
          <Calls calls={callsFor(currency, x.stance)} />
        </div>
      ))}
      {!hasUsdPair(currency) && <p className="mr-none">{currency} has no direct USD pair here.</p>}
      <Footer />
    </details>
  );
}
// yk-eof
