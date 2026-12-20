import { useSearchParams } from 'react-router-dom';
import Library from './Library';
import Workspace from './Workspace';
import './analysis.css';

export default function AnalysisPage() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('a');
  const open = (v: string | null) => { const n = new URLSearchParams(sp); if (v) n.set('a', v); else n.delete('a'); setSp(n); };
  return (
    <div className="yk-page ac-page">
      <div className="yk-hero yk-stack"><h1>Analysis Center</h1><p className="yk-lead">Chart, drawings, levels, checklist, news and files for each analysis, in one clean place.</p></div>
      {id && /^[0-9a-f-]{36}$/i.test(id) ? <Workspace key={id} id={id} onBack={() => open(null)} /> : <Library onOpen={(v) => open(v)} />}
    </div>
  );
}
// yk-eof
