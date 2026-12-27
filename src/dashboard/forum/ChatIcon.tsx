import { api } from './backend';
import type { FChannel } from './types';

/** Picture of a group or channel: its photo, else its icon, else its first letter. */
export default function ChatIcon({ c, size = 46 }: { c: Pick<FChannel, 'name' | 'icon' | 'photo' | 'kind'>; size?: number }) {
  const letter = (c.name ?? '').trim().charAt(0).toUpperCase() || '#';
  const emoji = c.kind === 'group' || c.kind === 'channel' ? (c.icon ?? '') : '';
  return (
    <span className="fm-chicon fm-gicon" style={{ width: size, height: size, fontSize: Math.round(size * 0.44) }} aria-hidden="true">
      {c.photo ? <img src={api.avatarUrl(c.photo)} alt="" loading="lazy" decoding="async" draggable={false} /> : (emoji !== '' ? emoji : letter)}
    </span>
  );
}
// yk-eof
