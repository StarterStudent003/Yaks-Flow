import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';

interface Props {
  src: string;
  config: Record<string, unknown>;
  title: string;
  linkLabel: string;
  linkHref: string;
}

type Phase = 'loading' | 'ready' | 'failed';

/** Embeds a free TradingView widget. The widget loads live data straight from TradingView. */
export default function TradingViewWidget({ src, config, title, linkLabel, linkHref }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [attempt, setAttempt] = useState<number>(0);
  const key = JSON.stringify(config);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    setPhase('loading');
    el.innerHTML = '';

    const box = document.createElement('div');
    box.className = 'tradingview-widget-container';
    box.style.height = '100%';
    box.style.width = '100%';

    const inner = document.createElement('div');
    inner.className = 'tradingview-widget-container__widget';
    inner.style.height = 'calc(100% - 22px)';
    inner.style.width = '100%';

    const copy = document.createElement('div');
    copy.className = 'tradingview-widget-copyright';
    const a = document.createElement('a');
    a.href = linkHref;
    a.target = '_blank';
    a.rel = 'noopener nofollow';
    a.textContent = linkLabel;
    copy.appendChild(a);
    copy.appendChild(document.createTextNode(' by TradingView'));

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = src;
    script.async = true;
    script.innerHTML = key;
    script.onerror = () => setPhase('failed');

    box.appendChild(inner);
    box.appendChild(copy);
    box.appendChild(script);
    el.appendChild(box);

    const seen = new MutationObserver(() => {
      if (el.querySelector('iframe')) { setPhase('ready'); seen.disconnect(); }
    });
    seen.observe(el, { childList: true, subtree: true });
    const giveUp = window.setTimeout(() => {
      if (!el.querySelector('iframe')) setPhase('failed');
    }, 15000);

    return () => {
      seen.disconnect();
      window.clearTimeout(giveUp);
      el.innerHTML = '';
    };
  }, [src, key, linkHref, linkLabel, attempt]);

  return (
    <div className="ds-tv" role="region" aria-label={title}>
      <div ref={host} className="ds-tv-host" />
      {phase === 'loading' && <div className="ds-tv-state"><span className="yk-sk" style={{ width: '60%', height: 14, borderRadius: 8 }} /><span>Loading live {title.toLowerCase()}</span></div>}
      {phase === 'failed' && (
        <div className="ds-tv-state is-failed">
          <strong>Live data unavailable</strong>
          <span>The chart could not reach TradingView. Check your internet connection.</span>
          <button type="button" className="ds-btn" onClick={() => setAttempt((n) => n + 1)}><RotateCw size={16} aria-hidden="true" /> Try again</button>
        </div>
      )}
    </div>
  );
}
// yk-eof
