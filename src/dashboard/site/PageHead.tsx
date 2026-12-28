import type { ReactNode } from 'react';
export default function PageHead({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead: string; children?: ReactNode }) {
  return (
    <section className="st-ph2">
      <div className="st-wrap">
        <p className="st-eyebrow st-in" style={{ animationDelay: '.05s' }}>{eyebrow}</p>
        <h1 className="st-in" style={{ animationDelay: '.15s' }}>{title}</h1>
        <p className="st-sub st-in" style={{ animationDelay: '.3s' }}>{lead}</p>
        {children}
      </div>
    </section>
  );
}
// yk-eof
