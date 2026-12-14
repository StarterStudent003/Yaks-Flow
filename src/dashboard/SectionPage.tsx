import { Link, useParams } from 'react-router-dom';
import { NAV } from './nav';

export default function SectionPage() {
  const { section } = useParams();
  const item = NAV.find((n) => n.slug === section);

  if (!item) {
    return (
      <div className="yk-page">
        <section className="yk-hero">
          <h1>Section not found</h1>
          <p><Link to="/dashboard">Return to Dashboard Overview</Link></p>
        </section>
      </div>
    );
  }

  const Icon = item.icon;
  return (
    <div className="yk-page">
      <section className="yk-hero">
        <h1>{item.label}</h1>
        <p>{item.purpose}</p>
      </section>

      {item.subs.length > 0 && (
        <section className="yk-panel" aria-label="Sub-sections">
          <div className="yk-panel-head"><h2>Sub-sections</h2><span>Planned structure</span></div>
          <ul className="yk-subs">
            {item.subs.map((s) => (<li key={s}><span>{s}</span><em>Planned</em></li>))}
          </ul>
        </section>
      )}

      <section className="yk-panel">
        <div className="yk-status">
          <Icon size={28} aria-hidden="true" />
          <div>
            <strong>Not yet implemented</strong>
            <p>This section has its place in the navigation, but its tools are planned for a later stage. Nothing here is live and no data is stored yet.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
// yk-eof
