import { Link, useParams } from 'react-router-dom';
import { NAV } from './nav';

export default function SectionPage() {
  const { section } = useParams();
  const item = NAV.find((n) => n.slug === section);

  if (!item) {
    return (
      <div className="yk-page">
        <div className="yk-hero yk-stack">
          <h1>Not found</h1>
          <Link to="/dashboard" className="yk-more">Back to overview</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="yk-page">
      <div className="yk-hero yk-stack">
        <h1>{item.label}</h1>
        {item.purpose && <p className="yk-lead">{item.purpose}</p>}
      </div>

      {item.subs.length > 0 && (
        <section className={'yk-panel yk-t-' + item.tone} aria-label="Sub-sections">
          <ul className="yk-subs">
            {item.subs.map((s) => (<li key={s}><span>{s}</span><em>Soon</em></li>))}
          </ul>
        </section>
      )}
    </div>
  );
}
// yk-eof
