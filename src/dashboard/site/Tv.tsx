import { useEffect, useRef, useState } from 'react';

/** The first four are always shown. The rest drop down with "More rates". */
const MAIN = ['FX:EURUSD', 'FX:GBPUSD', 'FX:USDJPY', 'OANDA:XAUUSD'];
const MORE = ['FX:USDCHF', 'FX:AUDUSD', 'FX:USDCAD', 'FX:NZDUSD', 'FX:EURGBP', 'FX:EURJPY', 'FX:GBPJPY', 'OANDA:XAGUSD'];

/** One live price card from TradingView. It has a fixed size, so nothing gets cut off. */
function Quote({ symbol }: { symbol: string }) {
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.innerHTML = '';
    const slot = document.createElement('div');
    slot.className = 'tradingview-widget-container__widget';
    const s = document.createElement('script');
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-single-quote.js';
    s.async = true;
    s.text = JSON.stringify({ symbol, width: '100%', colorTheme: 'light', isTransparent: true, locale: 'en' });
    el.append(slot, s);
    return () => { el.innerHTML = ''; };
  }, [symbol]);
  return <div className="tradingview-widget-container st-q" ref={box} />;
}

/** Real-time forex rates. */
export default function LiveForex() {
  const [all, setAll] = useState(false);
  return (
    <section className="st-sec st-light st-fxlive">
      <div className="st-wrap">
        <div className="st-sh"><p className="st-eyebrow">Live forex</p><h2 className="st-h2">Exchange rates, moving now.</h2><p className="st-lead">Major currency pairs, gold and silver in real time.</p></div>
        <div className="st-qgrid">{(all ? [...MAIN, ...MORE] : MAIN).map((s) => <Quote key={s} symbol={s} />)}</div>
        <button type="button" className="st-btn st-more" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Fewer rates' : 'More rates'}</button>
        <p className="st-fine"><a href="https://www.tradingview.com/markets/currencies/" target="_blank" rel="noopener noreferrer">Forex quotes by TradingView</a></p>
      </div>
    </section>
  );
}
// yk-eof
