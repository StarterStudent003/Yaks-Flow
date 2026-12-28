import { FaFacebookF, FaInstagram, FaLinkedinIn, FaTelegram, FaTiktok, FaWhatsapp, FaXTwitter, FaYoutube } from 'react-icons/fa6';
import type { IconType } from 'react-icons';

export type SocialId = 'instagram' | 'telegram' | 'youtube' | 'x' | 'facebook' | 'tiktok' | 'whatsapp' | 'linkedin';
export const SOCIALS: { id: SocialId; label: string; Icon: IconType; hint: string }[] = [
  { id: 'instagram', label: 'Instagram', Icon: FaInstagram, hint: 'https://instagram.com/yourname' },
  { id: 'telegram', label: 'Telegram', Icon: FaTelegram, hint: 'https://t.me/yourname' },
  { id: 'youtube', label: 'YouTube', Icon: FaYoutube, hint: 'https://youtube.com/@yourname' },
  { id: 'x', label: 'X', Icon: FaXTwitter, hint: 'https://x.com/yourname' },
  { id: 'facebook', label: 'Facebook', Icon: FaFacebookF, hint: 'https://facebook.com/yourpage' },
  { id: 'tiktok', label: 'TikTok', Icon: FaTiktok, hint: 'https://tiktok.com/@yourname' },
  { id: 'whatsapp', label: 'WhatsApp', Icon: FaWhatsapp, hint: 'https://wa.me/234XXXXXXXXXX' },
  { id: 'linkedin', label: 'LinkedIn', Icon: FaLinkedinIn, hint: 'https://linkedin.com/in/yourname' },
];

/** Only real web addresses are ever used as links. Anything else is dropped. */
export function safeUrl(v: unknown): string {
  if (typeof v !== 'string') return '';
  const t = v.trim().slice(0, 300);
  try { const u = new URL(t); return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''; } catch { return ''; }
}

export function SocialRow({ links, size = 18, all = false }: { links: Partial<Record<SocialId, string>>; size?: number; all?: boolean }) {
  const on = SOCIALS.filter((s) => all || safeUrl(links[s.id]) !== '');
  if (on.length === 0) return null;
  return (
    <ul className="st-soc">
      {on.map(({ id, label, Icon }) => (
        <li key={id} className={'is-' + id}>{safeUrl(links[id])
          ? <a href={safeUrl(links[id])} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}><Icon size={size} aria-hidden="true" /></a>
          : <span role="img" aria-label={label + ' coming soon'} title={label + ' coming soon'}><Icon size={size} aria-hidden="true" /></span>}</li>
      ))}
    </ul>
  );
}
// yk-eof
