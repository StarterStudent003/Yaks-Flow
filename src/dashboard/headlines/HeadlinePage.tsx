import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { SOURCES } from './sources';
import { IMP_LABEL, catLabel } from './classify';
import { data } from './store';
import type { Imp } from './classify';
import './headlines.css';
import { HeadlineRead } from '../market/MarketRead';
import '../design/blue.css';

const clock = (t: number): string => new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const WHY: Record<Imp, string> = {
  critical: 'Critical: the title looks like a rate decision, a policy statement or an emergency meeting.',
  high: 'High: the title looks like minutes, projections, testimony, a press conference or a speech by a senior official.',
  normal: 'Normal: an ordinary announcement or publication.',
  low: 'Low: the title looks routine, such as an appointment, an enforcement order or an administrative notice.',
};

/** One headline, on its own page. Everything shown comes from the central bank's own feed. */
export default function HeadlinePage() {
  const { id = '' } = useParams();
  const key = decodeURIComponent(id);
  const item = data.use().items.find((i) => i.id === key);
  const back = <Link to="/dashboard/news?tab=headlines" className="hp-back"><ArrowLeft size={16} aria-hidden="true" /> All headlines</Link>;
  if (!item) {
    return (
      <div className="yk-page hp">
        {back}
        <div className="yk-empty" role="status">This headline is no longer in the list. Headlines are kept for 14 days, and only while the source still lists them.</div>
      </div>
    );
  }
  const src = SOURCES.find((s) => s.id === item.sourceId);
  return (
    <div className="yk-page hp">
      {back}
      <article className="hp-card">
        <div className="hl-tags">
          <span className="hl-cur">{item.currency}</span>
          <span className={'hl-imp hl-imp-' + item.imp}>{IMP_LABEL[item.imp]}</span>
          <span className="hl-cat">{catLabel(item.cat)}</span>
        </div>
        <h1>{item.title}</h1>
        <dl className="hp-grid">
          <div><dt>Source</dt><dd>{src?.org ?? item.sourceId}</dd></div>
          <div><dt>Feed</dt><dd>{src?.name ?? item.sourceId}</dd></div>
          <div><dt>Published</dt><dd>{clock(item.published)}</dd></div>
          <div><dt>Received here</dt><dd>{clock(item.received)}</dd></div>
          <div><dt>Last seen in feed</dt><dd>{clock(item.updated)}</dd></div>
          <div><dt>Priority</dt><dd>{IMP_LABEL[item.imp]}</dd></div>
        </dl>
        <p className="hp-why">{WHY[item.imp]} Priority is set from keywords in the title. It says nothing about what a price will do.</p>
        <HeadlineRead title={item.title} currency={item.currency} />
        <a className="yk-btn" href={item.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Read it at the source</a>
      </article>
    </div>
  );
}
// yk-eof
