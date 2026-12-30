import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { AdPopup, AdSlot } from './AdSlot';
import { useWho } from '../clients/who';

/** Ads inside the dashboards: a pop-up, and one ad at the top of the page content (big on the overview, a slim strip elsewhere). */
export default function DashboardAds() {
  const { pathname } = useLocation();
  const who = useWho();
  const [host, setHost] = useState<HTMLElement | null>(null);
  const place = who.role === 'client' ? 'client' : 'admin';
  useEffect(() => {
    const main = document.querySelector<HTMLElement>('.yk-main, .yk-cmain');
    if (!main) { setHost(null); return; }
    const h = document.createElement('div');
    h.className = 'yk-adhost';
    main.prepend(h);
    setHost(h);
    return () => { h.remove(); setHost(null); };
  }, [pathname]);
  if (!who.ready) return null;
  const home = pathname.replace(/\/$/, '') === '/dashboard';
  return (
    <>
      <AdPopup place={place} />
      {host && createPortal(home
        ? <><AdSlot place={place} formats={['hero']} /><AdSlot place={place} formats={['card']} /></>
        : <AdSlot place={place} formats={['banner']} closable />, host)}
    </>
  );
}
// yk-eof
