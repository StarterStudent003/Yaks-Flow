import { useEffect, useRef } from 'react';

const PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD', 'EURGBP', 'EURJPY', 'GBPJPY'];
const CONFIG = JSON.stringify({
  width: '100%', height: '100%', colorTheme: 'light', locale: 'en', showSymbolLogo: true, isTransparent: false,
  symbolsGroups: [
    { name: 'Forex', symbols: PAIRS.map((p) => ({ name: 'FX:' + p, displayName: p.slice(0, 3) + '/' + p.slice(3) })) },
    { name: 'Gold and silver', symbols: [{ name: 'OANDA:XAUUSD', displayName: 'Gold' }, { name: 'OANDA:XAGUSD', displayName: 'Silver' }] },
  ],
});

/** Real-time forex rates from TradingView's free quotes widget. */
export default function LiveForex() {
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.innerHTML = '';
    const slot = document.createElement('div');
    slot.className = 'tradingview-widget-container__widget';
    slot.style.height = '100%';
    const s = document.createElement('script');
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js';
    s.async = true;
    s.text = CONFIG;
    el.append(slot, s);
    return () => { el.innerHTML = ''; };
  }, []);
  return (
    <section className="st-sec st-light st-fxlive">
      <div className="st-wrap">
        <div className="st-sh"><p className="st-eyebrow">Live forex</p><h2 className="st-h2">Exchange rates, moving now.</h2><p className="st-lead">Major currency pairs, gold and silver in real time.</p></div>
        <div className="tradingview-widget-container st-tv" ref={box} />
        <p className="st-fine"><a href="https://www.tradingview.com/markets/currencies/" target="_blank" rel="noopener noreferrer">Forex quotes by TradingView</a></p>
      </div>
    </section>
  );
}
// yk-eof
