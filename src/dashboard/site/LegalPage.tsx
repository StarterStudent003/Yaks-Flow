import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { LEGAL_KINDS, LEGAL_TITLE } from './legal';
import { legalFor, useManaged } from './manage';
import type { LegalKind } from './legal';
import { useSiteConfig } from './data';
import SiteLayout from './SiteLayout';

const UPDATED = '28 December 2026';
export default function LegalPage() {
  const cfg = useSiteConfig();
  const m = useManaged();
  const { kind } = useParams<{ kind: string }>();
  const k = LEGAL_KINDS.find((x) => x === kind) as LegalKind | undefined;
  useEffect(() => { if (k) document.title = LEGAL_TITLE[k] + ' · ' + cfg.brand; }, [k, cfg.brand]);
  if (!k) return <Navigate to="/" replace />;
  const d = legalFor(m, k, cfg.brand, cfg.email);
  return (
    <SiteLayout cfg={cfg}>
      <div className="st-light st-legalbg"><article className="st-legal st-wrap">
        <p className="st-eyebrow">Legal</p>
        <h1>{d.title}</h1>
        <p className="st-lead">{d.intro}</p>
        <nav className="st-lnav" aria-label="Legal pages">{LEGAL_KINDS.map((x) => <Link key={x} to={'/legal/' + x} className={x === k ? 'is-on' : ''}>{LEGAL_TITLE[x]}</Link>)}</nav>
        {d.sections.map((s, i) => (
          <section key={s.h}><h2><span>{String(i + 1).padStart(2, '0')}</span>{s.h}</h2>{s.p.map((t) => <p key={t}>{t}</p>)}</section>
        ))}
        <p className="st-fine">Last updated {d.updated || UPDATED}.</p>
      </article></div>
    </SiteLayout>
  );
}
// yk-eof
