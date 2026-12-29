import { useState } from 'react';
import { Link } from 'react-router-dom';
import { decide, readConsent } from './consent';
import type { Choice } from './consent';
import type { Cookies } from './manage';

export default function CookieBanner({ c }: { c: Cookies }) {
  const [open, setOpen] = useState(() => { const x = readConsent(); return !x || x.v !== c.version; });
  const pick = (choice: Choice): void => { decide(choice, c.version, c.record); setOpen(false); };
  if (!open) return <button type="button" className="st-cklink" onClick={() => setOpen(true)}>Cookie choices</button>;
  return (
    <div className="st-ck" role="dialog" aria-label={c.title}>
      <h2>{c.title}</h2>
      <p>{c.text} <Link to="/legal/cookies">Read more</Link></p>
      <div><button type="button" className="st-btn is-solid" onClick={() => pick('accepted')}>{c.accept}</button><button type="button" className="st-btn" onClick={() => pick('rejected')}>{c.reject}</button></div>
    </div>
  );
}
// yk-eof
