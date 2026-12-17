import { api } from './backend';
import type { FProfile } from './types';

export const ACCENTS = ['#7544A8', '#C8192E', '#00B8D4', '#E0A100', '#2E9E6B', '#D6457A', '#3F6AD8', '#8A8FA0'];

interface Mini { display_name: string; avatar_kind: FProfile['avatar_kind']; avatar_value: string; accent: string }

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter((x) => x !== '');
  const s = parts.length >= 2 ? parts[0].charAt(0) + parts[1].charAt(0) : (parts[0] ?? '?').slice(0, 2);
  return s.toUpperCase();
}

export default function Avatar({ p, size = 40, online }: { p: Mini | undefined; size?: number; online?: boolean }) {
  const q: Mini = p ?? { display_name: '?', avatar_kind: 'initials', avatar_value: '', accent: '#8A8FA0' };
  const ring = q.accent || '#7544A8';
  return (
    <span className="fm-av" style={{ width: size, height: size, ['--ac' as string]: ring, fontSize: Math.round(size * 0.42) }} aria-hidden="true">
      <span className="fm-av-in">
        {q.avatar_kind === 'upload' && q.avatar_value !== '' ? <img src={api.avatarUrl(q.avatar_value)} alt="" loading="lazy" decoding="async" draggable={false} />
          : q.avatar_kind === 'emoji' && q.avatar_value !== '' ? <span className="fm-av-emoji">{q.avatar_value}</span>
          : <span className="fm-av-init">{initialsOf(q.display_name)}</span>}
      </span>
      {online !== undefined && <i className={'fm-dot' + (online ? ' is-on' : '')} />}
    </span>
  );
}
// yk-eof
