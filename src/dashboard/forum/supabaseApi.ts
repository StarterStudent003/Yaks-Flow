import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import type {
  FAudit, FChannel, FDirEntry, FStatusGroup, FStatusItem, FSubscriber, FMessage, FProfile, FReport, ForumApi, LiveEvent, PostArgs, ProfileInput, Room, RoomState,
} from './types';

class ForumError extends Error {}

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new ForumError(/could not find the function|schema cache/i.test(error.message) ? 'This needs yaks-supabase-v131.sql to be run in Supabase first.' : error.message);
  return data as T;
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
  'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav',
  'application/pdf': 'pdf', 'text/plain': 'txt', 'text/csv': 'csv', 'application/zip': 'zip',
};

async function userId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new ForumError('Please sign in again.');
  return data.user.id;
}

const signedCache = new Map<string, { url: string; at: number }>();
const SIGN_TTL = 50 * 60 * 1000;

function dbPayloadMessageId(p: { new?: Record<string, unknown>; old?: Record<string, unknown> }, key: string): string | null {
  const n = p.new && typeof p.new[key] === 'string' ? (p.new[key] as string) : null;
  const o = p.old && typeof p.old[key] === 'string' ? (p.old[key] as string) : null;
  return n ?? o;
}

export const supabaseApi: ForumApi = {
  async me() {
    const profile = await rpc<FProfile>('forum_ensure_profile');
    return { userId: profile.user_id, profile };
  },
  saveProfile: (p: ProfileInput) => rpc<FProfile>('forum_save_profile', {
    p_display: p.display, p_username: p.username, p_avatar_kind: p.avatarKind, p_avatar_value: p.avatarValue,
    p_accent: p.accent, p_bio: p.bio, p_status: p.status,
  }),
  channels: () => rpc<FChannel[]>('forum_channels_list'),
  members: () => rpc<FProfile[]>('forum_members_list'),
  messages: (channelId, before, limit) => rpc<FMessage[]>('forum_messages_page', { p_channel: channelId, p_before: before ?? null, p_limit: limit ?? 40 }),
  message: (id) => rpc<FMessage | null>('forum_message_get', { p_id: id }),
  pinned: (channelId) => rpc<FMessage[]>('forum_pinned', { p_channel: channelId }),
  search: (channelId, q) => rpc<FMessage[]>('forum_search', { p_channel: channelId, p_query: q, p_limit: 30 }),
  post: (a: PostArgs) => rpc<FMessage>('forum_post', {
    p_channel: a.channelId, p_kind: a.kind, p_body: a.body, p_reply_to: a.replyTo, p_attachments: a.attachments, p_mentions: a.mentions,
  }),
  edit: (id, body) => rpc<FMessage>('forum_edit_message', { p_id: id, p_body: body }),
  async remove(id) { await rpc<null>('forum_delete_message', { p_id: id }); },
  react: (id, emoji) => rpc<FMessage>('forum_toggle_reaction', { p_message: id, p_emoji: emoji }),
  createPoll: (channelId, question, options, multiple, closesAt) => rpc<FMessage>('forum_create_poll', {
    p_channel: channelId, p_question: question, p_options: options, p_multiple: multiple, p_closes_at: closesAt,
  }),
  vote: (id, optionId, on) => rpc<FMessage>('forum_vote', { p_message: id, p_option: optionId, p_on: on }),
  createEvent: (channelId, title, description, starts, ends, location) => rpc<FMessage>('forum_create_event', {
    p_channel: channelId, p_title: title, p_description: description, p_starts: starts, p_ends: ends, p_location: location,
  }),
  rsvp: (id, status) => rpc<FMessage>('forum_rsvp', { p_message: id, p_status: status }),
  pin: (id, on) => rpc<FMessage>('forum_pin', { p_message: id, p_pinned: on }),
  async report(id, reason) { await rpc<null>('forum_report', { p_message: id, p_reason: reason }); },
  async markRead(channelId) { await rpc<null>('forum_mark_read', { p_channel: channelId }); },
  // Who has read this chat up to when. Returns nothing (no ticks beyond Sent) until yaks-supabase-v115.sql has been run.
  async reads(channelId) {
    try { return (await rpc<{ user_id: string; last_read_at: string }[] | null>('forum_channel_reads', { p_channel: channelId })) ?? []; } catch { return []; }
  },
  reports: () => rpc<FReport[]>('forum_reports_list'),
  async resolveReport(id) { await rpc<null>('forum_resolve_report', { p_id: id }); },
  audit: () => rpc<FAudit[]>('forum_audit_list', { p_limit: 80 }),
  async setRole(uid, role) { await rpc<unknown>('forum_set_role', { p_target: uid, p_role: role }); },
  async sanction(uid, kind, minutes, reason) { await rpc<unknown>('forum_sanction', { p_target: uid, p_kind: kind, p_minutes: minutes, p_reason: reason }); },
  async lift(uid, kind) { await rpc<unknown>('forum_lift_sanction', { p_target: uid, p_kind: kind }); },
  createChannel: (name, topic, icon, kind, slowmode, members) => rpc<FChannel>('forum_create_channel', {
    p_name: name, p_topic: topic, p_icon: icon, p_kind: kind, p_slowmode: slowmode, p_members: members,
  }),
  async updateChannel(id, name, topic, icon, slowmode, archived) {
    await rpc<unknown>('forum_update_channel', { p_id: id, p_name: name, p_topic: topic, p_icon: icon, p_slowmode: slowmode, p_archived: archived });
  },
  async channelMember(channelId, uid, add) { await rpc<null>('forum_channel_member', { p_channel: channelId, p_user: uid, p_add: add }); },
  openDm: (uid) => rpc<FChannel>('forum_open_dm', { p_other: uid }),

  async upload(file, name) {
    const uid = await userId();
    const mime = file.type || 'application/octet-stream';
    const ext = EXT[mime] ?? (name.includes('.') ? name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) : 'bin');
    const path = uid + '/' + uuid() + '.' + (ext || 'bin');
    const { error } = await supabase.storage.from('forum-media').upload(path, file, { contentType: mime, cacheControl: '31536000', upsert: false });
    if (error) throw new ForumError(error.message);
    return { path };
  },
  async uploadAvatar(file) {
    const uid = await userId();
    const path = uid + '/' + uuid() + '.webp';
    const { error } = await supabase.storage.from('forum-avatars').upload(path, file, { contentType: 'image/webp', cacheControl: '31536000', upsert: false });
    if (error) throw new ForumError(error.message);
    return path;
  },
  async signedUrls(paths) {
    const out: Record<string, string> = {};
    const need: string[] = [];
    const now = Date.now();
    for (const p of paths) {
      const c = signedCache.get(p);
      if (c && now - c.at < SIGN_TTL) out[p] = c.url; else if (!need.includes(p)) need.push(p);
    }
    if (need.length > 0) {
      const { data, error } = await supabase.storage.from('forum-media').createSignedUrls(need, 3600);
      if (error) throw new ForumError(error.message);
      for (const d of data ?? []) {
        if (d.path && d.signedUrl) { signedCache.set(d.path, { url: d.signedUrl, at: now }); out[d.path] = d.signedUrl; }
      }
    }
    return out;
  },
  avatarUrl: (path) => supabase.storage.from('forum-avatars').getPublicUrl(path).data.publicUrl,

  // ---- groups, channels, status, last seen
  createGroup: (name, topic, icon, members) => rpc<FChannel>('forum_create_group', { p_name: name, p_topic: topic, p_icon: icon, p_members: members }),
  createBroadcast: (name, topic, icon) => rpc<FChannel>('forum_create_broadcast', { p_name: name, p_topic: topic, p_icon: icon }),
  chatEdit: (id, name, topic, icon, photo) => rpc<FChannel>('forum_chat_edit', { p_id: id, p_name: name, p_topic: topic, p_icon: icon, p_photo: photo }),
  async chatMember(channelId, uid, add) { await rpc<null>('forum_chat_member', { p_channel: channelId, p_user: uid, p_add: add }); },
  async chatAdminSet(channelId, uid, admin) { await rpc<null>('forum_chat_admin_set', { p_channel: channelId, p_user: uid, p_admin: admin }); },
  async chatLeave(channelId) { await rpc<null>('forum_chat_leave', { p_channel: channelId }); },
  joinByCode: (code) => rpc<FChannel>('forum_join_by_code', { p_code: code }),
  rotateInvite: (channelId) => rpc<string>('forum_rotate_invite', { p_channel: channelId }),
  directory: () => rpc<FDirEntry[]>('forum_channel_directory'),
  async setSubscribed(channelId, on) { await rpc<unknown>('forum_subscribe', { p_channel: channelId, p_on: on }); },
  channelSubscribers: (channelId) => rpc<FSubscriber[]>('forum_channel_subscribers', { p_channel: channelId }),
  async views(channelId, ids, mark) { return (await rpc<Record<string, number> | null>('forum_views', { p_channel: channelId, p_ids: ids, p_mark: mark })) ?? {}; },
  async touch() { await rpc<null>('forum_touch'); },
  async setPrivacy(hide) { return (await rpc<boolean>('forum_set_privacy', { p_hide: hide })) === true; },
  async myPrivacy() { return (await rpc<boolean>('forum_my_privacy')) === true; },
  async lastSeen(ids) { return (await rpc<Record<string, string> | null>('forum_last_seen', { p_users: ids })) ?? {}; },
  async statusFeed() { return (await rpc<FStatusGroup[] | null>('forum_status_feed')) ?? []; },
  statusPost: (kind, body, bg, media) => rpc<FStatusItem>('forum_status_post', { p_kind: kind, p_body: body, p_bg: bg, p_media: media }),
  async statusView(id) { await rpc<null>('forum_status_view', { p_id: id }); },
  async statusViewers(id) { return (await rpc<{ user_id: string; viewed_at: string }[] | null>('forum_status_viewers', { p_id: id })) ?? []; },
  async statusDelete(id) { await rpc<null>('forum_status_delete', { p_id: id }); },
  async uploadStatus(file) {
    const uid = await userId();
    const path = uid + '/' + uuid() + '.webp';
    const { error } = await supabase.storage.from('forum-status').upload(path, file, { contentType: 'image/webp', cacheControl: '86400', upsert: false });
    if (error) throw new ForumError(/bucket not found/i.test(error.message) ? 'This needs yaks-supabase-v131.sql to be run in Supabase first.' : error.message);
    return path;
  },
  async statusUrls(paths) {
    const out: Record<string, string> = {};
    const { data } = await supabase.storage.from('forum-status').createSignedUrls(paths, 3600);
    for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
    return out;
  },
  // Its own live channel: if the 1.0.31 SQL has not been run yet, only this one fails, never the messages.
  subscribeExtras(onEvent: () => void) {
    const ch = supabase.channel('yk-forum-extra-' + uuid());
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'forum_status' }, () => onEvent());
    ch.subscribe();
    return () => { void supabase.removeChannel(ch); };
  },

  subscribe(onEvent: (e: LiveEvent) => void) {
    const ch = supabase.channel('yk-forum-db-' + uuid());
    const on = (table: string, key: string | null) => {
      ch.on('postgres_changes', { event: '*', schema: 'public', table }, (p) => {
        const row = p as unknown as { new?: Record<string, unknown>; old?: Record<string, unknown> };
        if (table === 'forum_messages') {
          const id = dbPayloadMessageId(row, 'id');
          const channelId = dbPayloadMessageId(row, 'channel_id');
          if (id) onEvent({ type: 'message', id, channelId });
        } else if (table === 'forum_channel_members') { onEvent({ type: 'channels' }); } else if (key) {
          const id = dbPayloadMessageId(row, key);
          if (id) onEvent({ type: 'message', id, channelId: null });
        } else if (table === 'forum_channels') onEvent({ type: 'channels' });
        else onEvent({ type: 'members' });
      });
    };
    on('forum_messages', null);
    on('forum_reactions', 'message_id');
    on('forum_poll_votes', 'message_id');
    on('forum_event_rsvps', 'message_id');
    on('forum_attachments', 'message_id');
    on('forum_channels', null);
    on('forum_profiles', null);
    on('forum_staff', null);
    on('forum_sanctions', null);
    on('forum_channel_members', null); // added to a group, or a subscriber joins: lists update at once (live after the 1.0.31 SQL)
    ch.subscribe();
    return () => { void supabase.removeChannel(ch); };
  },

  joinRoom(userId: string, onState: (s: RoomState) => void): Room {
    const typing = new Map<string, { channelId: string; at: number }>();
    let online: string[] = [];
    let ch: RealtimeChannel | null = supabase.channel('yk-forum-room', { config: { presence: { key: userId } } });
    const push = () => {
      const now = Date.now();
      const list: { userId: string; channelId: string }[] = [];
      typing.forEach((v, k) => { if (now - v.at < 4000 && k !== userId) list.push({ userId: k, channelId: v.channelId }); });
      onState({ online, typing: list });
    };
    ch.on('presence', { event: 'sync' }, () => { online = Object.keys(ch?.presenceState() ?? {}); push(); });
    ch.on('broadcast', { event: 'typing' }, (m) => {
      const pl = m.payload as { userId?: string; channelId?: string | null } | undefined;
      if (!pl || typeof pl.userId !== 'string') return;
      if (pl.channelId) typing.set(pl.userId, { channelId: pl.channelId, at: Date.now() }); else typing.delete(pl.userId);
      push();
    });
    ch.subscribe((status) => { if (status === 'SUBSCRIBED') void ch?.track({ at: Date.now() }); });
    const tick = window.setInterval(push, 2000);
    let lastSent = 0;
    return {
      setTyping(channelId) {
        const now = Date.now();
        if (channelId && now - lastSent < 2500) return;
        lastSent = channelId ? now : 0;
        void ch?.send({ type: 'broadcast', event: 'typing', payload: { userId, channelId } });
      },
      leave() { window.clearInterval(tick); if (ch) { void supabase.removeChannel(ch); ch = null; } },
    };
  },
};
// yk-eof
