import { Link } from 'react-router-dom';
import ClientsPanel from './ClientsPanel';
import { useWho } from './who';

export default function ClientsPage() {
  const w = useWho();
  if (!w.ready) return <div className="yk-page"><div className="yk-hero"><h1>Clients</h1></div></div>;
  if (!w.staff) {
    return (
      <div className="yk-page"><div className="yk-hero yk-stack"><h1>Clients</h1><p>Only staff can manage clients.</p><Link to="/dashboard" className="yk-more">Back to overview</Link></div></div>
    );
  }
  return (
    <div className="yk-page">
      <div className="yk-hero"><h1>Clients</h1><span className="yk-chip">Staff only</span></div>
      <ClientsPanel />
    </div>
  );
}
// yk-eof
