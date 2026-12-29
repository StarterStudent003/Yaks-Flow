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

/** Used until the team's own pages are saved in the Website tab. */
const HOME_LINK: Record<SocialId, string> = {
  instagram: 'https://www.instagram.com/', telegram: 'https://telegram.org/', youtube: 'https://www.youtube.com/', x: 'https://x.com/',
  facebook: 'https://www.facebook.com/', tiktok: 'https://www.tiktok.com/', whatsapp: 'https://www.whatsapp.com/', linkedin: 'https://www.linkedin.com/',
};

/** Only real web addresses are ever used as links. Anything else is dropped. */
export function safeUrl(v: unknown): string {
  if (typeof v !== 'string') return '';
  const t = v.trim().slice(0, 300);
  try { const u = new URL(t); return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''; } catch { return ''; }
}

const SHOWN: SocialId[] = ['x', 'facebook', 'instagram', 'youtube', 'tiktok', 'whatsapp'];

export function SocialRow({ links, size = 18, all = false, wa = '' }: { links: Partial<Record<SocialId, string>>; size?: number; all?: boolean; wa?: string }) {
  const on = SOCIALS.filter((s) => SHOWN.indexOf(s.id) >= 0 && (all || safeUrl(links[s.id]) !== ''));
  if (on.length === 0) return null;
  return (
    <ul className="st-soc">
      {on.map(({ id, label, Icon }) => (
        <li key={id} className={'is-' + id}><a href={safeUrl(links[id]) || (id === 'whatsapp' && wa ? wa : HOME_LINK[id])} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}><Icon size={size} aria-hidden="true" /></a></li>
      ))}
    </ul>
  );
}
// yk-eof
