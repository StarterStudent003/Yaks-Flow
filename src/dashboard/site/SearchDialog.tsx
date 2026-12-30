import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, FileText, GraduationCap, Search, X } from 'lucide-react';
import { GLOSSARY, LESSONS } from './learn/content';
import { ALL_LESSONS } from './course/courseData';
import { NAV } from './SiteLayout';

interface Hit { k: string; kind: 'Page' | 'Course' | 'Lesson' | 'Glossary'; title: string; note: string; go: () => void }

/** One search box for the whole site: pages, course lessons, short lessons and glossary terms. */
export default function SearchDialog({ onClose, recent }: { onClose: () => void; recent: string[] }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const box = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    box.current?.focus();
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [onClose]);
  const all = useMemo<Hit[]>(() => [
    ...NAV.map(([p, l]): Hit => ({ k: 'p' + p, kind: 'Page', title: l, note: p, go: () => nav(p) })),
    ...ALL_LESSONS.map((l): Hit => ({ k: l.id, kind: 'Course', title: l.title, note: l.key, go: () => nav('/course', { state: { lesson: l.id } }) })),
    ...LESSONS.map((l): Hit => ({ k: 'l' + l.id, kind: 'Lesson', title: l.title, note: l.body[0] ?? '', go: () => nav('/learn#course') })),
    ...GLOSSARY.map((g): Hit => ({ k: 'g' + g.t, kind: 'Glossary', title: g.t, note: g.d, go: () => nav('/learn#glossary') })),
  ], [nav]);
  const t = q.trim().toLowerCase();
  const hits = useMemo(() => {
    if (t.length < 2) return [];
    const score = (h: Hit): number => (h.title.toLowerCase().startsWith(t) ? 0 : h.title.toLowerCase().includes(t) ? 1 : h.note.toLowerCase().includes(t) ? 2 : 9);
    return all.map((h) => [score(h), h] as const).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 10).map(([, h]) => h);
  }, [t, all]);
  const open = (h: Hit): void => { onClose(); h.go(); };
  const Icon = { Page: FileText, Course: GraduationCap, Lesson: BookOpen, Glossary: BookOpen };
  return (
    <div className="sq-bg" onClick={onClose}>
      <div className="sq" role="dialog" aria-modal="true" aria-label="Search the website" onClick={(e) => e.stopPropagation()}>
        <div className="sq-in"><Search size={18} aria-hidden="true" /><input ref={box} type="search" placeholder="Search pages, lessons and trading words" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) open(hits[0]); }} aria-label="Search" /><button type="button" aria-label="Close search" onClick={onClose}><X size={18} /></button></div>
        <ul className="sq-list">
          {t.length < 2 && <li className="sq-note">{recent.length ? 'Recent pages' : 'Type at least two letters. Press / any time to search.'}</li>}
          {t.length < 2 && recent.map((p) => <li key={p}><button type="button" onClick={() => { onClose(); nav(p); }}><FileText size={16} aria-hidden="true" /><span><b>{NAV.find(([x]) => x === p)?.[1] ?? p}</b><small>{p}</small></span></button></li>)}
          {t.length >= 2 && hits.length === 0 && <li className="sq-note">Nothing found. Try a shorter word such as spread, pip or risk.</li>}
          {hits.map((h) => { const I = Icon[h.kind]; return <li key={h.k}><button type="button" onClick={() => open(h)}><I size={16} aria-hidden="true" /><span><b>{h.title}</b><small>{h.kind} · {h.note.length > 90 ? h.note.slice(0, 90) + '...' : h.note}</small></span></button></li>; })}
        </ul>
      </div>
    </div>
  );
}
// yk-eof
