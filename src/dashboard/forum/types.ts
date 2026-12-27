export type Kind = 'text' | 'image' | 'video' | 'audio' | 'file' | 'poll' | 'event' | 'system';
export type ChannelKind = 'public' | 'announcement' | 'private' | 'dm' | 'group' | 'channel';
export type AvatarKind = 'emoji' | 'upload' | 'initials';

export interface FProfile {
  user_id: string; username: string; display_name: string;
  avatar_kind: AvatarKind; avatar_value: string; accent: string;
  bio: string; status_text: string; created_at: string;
  rank: number;                // 0 member, 1 moderator, 2 admin, 3 owner
  muted_until: string | null; banned: boolean;
}

export interface FChannel {
  id: string; slug: string; name: string; topic: string; icon: string; kind: ChannelKind;
  position: number; slowmode_seconds: number; archived: boolean; members: string[];
  unread: number; mention_unread: number;
  photo?: string; created_by?: string | null; member_count?: number; admins?: string[]; my_role?: '' | 'admin' | 'member';
  invite_code?: string | null; can_post?: boolean;
  last: { user_id: string | null; kind: Kind; snippet: string; created_at: string } | null;
}

export interface FAttachment {
  id: string; path: string; kind: 'image' | 'video' | 'audio' | 'file'; mime: string; size: number; name: string;
  width: number | null; height: number | null; duration_ms: number | null; waveform: number[] | null;
}
export interface FReaction { emoji: string; count: number; mine: boolean; users: string[]; }
export interface FPollOption { id: string; label: string; votes: number; mine: boolean; }
export interface FPoll { question: string; multiple: boolean; closes_at: string | null; options: FPollOption[]; voters: number; }
export interface FEventCard {
  title: string; description: string; starts_at: string; ends_at: string | null; location: string;
  going: number; maybe: number; no: number; mine: 'going' | 'maybe' | 'no' | null;
}
export interface FMessage {
  id: string; channel_id: string; user_id: string | null; kind: Kind; body: string;
  reply_to: string | null;
  reply: { id: string; user_id: string | null; kind: Kind; deleted: boolean; snippet: string } | null;
  mentions: string[]; pinned_at: string | null; edited_at: string | null; deleted_at: string | null; created_at: string;
  attachments: FAttachment[]; reactions: FReaction[]; poll: FPoll | null; event: FEventCard | null;
  pending?: boolean; failed?: string; temp?: string;
}

export interface UploadedFile { path: string; mime: string; size: number; name: string; width?: number; height?: number; duration_ms?: number; waveform?: number[]; }
export interface PostArgs { channelId: string; kind: 'text' | 'image' | 'video' | 'audio' | 'file'; body: string; replyTo: string | null; attachments: UploadedFile[]; mentions: string[]; }
export interface ProfileInput { display: string; username: string; avatarKind: AvatarKind; avatarValue: string; accent: string; bio: string; status: string; }
export interface FReport { id: string; reason: string; created_at: string; reporter_id: string | null; message: FMessage; }
export interface FAudit { id: number; actor_id: string | null; action: string; target_user_id: string | null; target_message: string | null; detail: Record<string, unknown>; created_at: string; }

export type LiveEvent =
  | { type: 'message'; id: string; channelId: string | null }
  | { type: 'channels' }
  | { type: 'members' };
export interface Room { setTyping: (channelId: string | null) => void; leave: () => void; }
export interface RoomState { online: string[]; typing: { userId: string; channelId: string }[]; }

export interface FStatusItem { id: string; kind: 'text' | 'image'; body: string; bg: string; media_path: string | null; created_at: string; viewed: boolean; views: number | null; }
export interface FStatusGroup { user_id: string; items: FStatusItem[]; all_viewed: boolean; latest: string; }
export interface FDirEntry { id: string; slug: string; name: string; topic: string; icon: string; photo: string; subscribers: number; subscribed: boolean; }
export interface FSubscriber { user_id: string; role: 'admin' | 'member'; joined: string; }

export interface ForumApi {
  me(): Promise<{ userId: string; profile: FProfile }>;
  saveProfile(p: ProfileInput): Promise<FProfile>;
  channels(): Promise<FChannel[]>;
  members(): Promise<FProfile[]>;
  messages(channelId: string, before?: string | null, limit?: number): Promise<FMessage[]>;
  message(id: string): Promise<FMessage | null>;
  pinned(channelId: string): Promise<FMessage[]>;
  search(channelId: string | null, q: string): Promise<FMessage[]>;
  post(a: PostArgs): Promise<FMessage>;
  edit(id: string, body: string): Promise<FMessage>;
  remove(id: string): Promise<void>;
  react(id: string, emoji: string): Promise<FMessage>;
  createPoll(channelId: string, question: string, options: string[], multiple: boolean, closesAt: string | null): Promise<FMessage>;
  vote(id: string, optionId: string, on: boolean): Promise<FMessage>;
  createEvent(channelId: string, title: string, description: string, starts: string, ends: string | null, location: string): Promise<FMessage>;
  rsvp(id: string, status: 'going' | 'maybe' | 'no' | null): Promise<FMessage>;
  pin(id: string, on: boolean): Promise<FMessage>;
  report(id: string, reason: string): Promise<void>;
  markRead(channelId: string): Promise<void>;
  reads(channelId: string): Promise<{ user_id: string; last_read_at: string }[]>;
  reports(): Promise<FReport[]>;
  resolveReport(id: string): Promise<void>;
  audit(): Promise<FAudit[]>;
  setRole(userId: string, role: 'admin' | 'moderator' | 'member'): Promise<void>;
  sanction(userId: string, kind: 'mute' | 'ban', minutes: number | null, reason: string): Promise<void>;
  lift(userId: string, kind: 'mute' | 'ban'): Promise<void>;
  createChannel(name: string, topic: string, icon: string, kind: 'public' | 'announcement' | 'private', slowmode: number, members: string[]): Promise<FChannel>;
  updateChannel(id: string, name: string, topic: string, icon: string, slowmode: number, archived: boolean): Promise<void>;
  channelMember(channelId: string, userId: string, add: boolean): Promise<void>;
  openDm(userId: string): Promise<FChannel>;
  upload(file: Blob, name: string): Promise<{ path: string }>;
  uploadAvatar(file: Blob): Promise<string>;
  signedUrls(paths: string[]): Promise<Record<string, string>>;
  avatarUrl(path: string): string;
  subscribe(onEvent: (e: LiveEvent) => void): () => void;
  joinRoom(userId: string, onState: (s: RoomState) => void): Room;
  // groups, channels, status, last seen
  createGroup(name: string, topic: string, icon: string, members: string[]): Promise<FChannel>;
  createBroadcast(name: string, topic: string, icon: string): Promise<FChannel>;
  chatEdit(id: string, name: string, topic: string, icon: string, photo: string | null): Promise<FChannel>;
  chatMember(channelId: string, userId: string, add: boolean): Promise<void>;
  chatAdminSet(channelId: string, userId: string, admin: boolean): Promise<void>;
  chatLeave(channelId: string): Promise<void>;
  joinByCode(code: string): Promise<FChannel>;
  rotateInvite(channelId: string): Promise<string>;
  directory(): Promise<FDirEntry[]>;
  setSubscribed(channelId: string, on: boolean): Promise<void>;
  channelSubscribers(channelId: string): Promise<FSubscriber[]>;
  views(channelId: string, ids: string[], mark: boolean): Promise<Record<string, number>>;
  touch(): Promise<void>;
  setPrivacy(hide: boolean): Promise<boolean>;
  myPrivacy(): Promise<boolean>;
  lastSeen(ids: string[]): Promise<Record<string, string>>;
  statusFeed(): Promise<FStatusGroup[]>;
  statusPost(kind: 'text' | 'image', body: string, bg: string, media: string | null): Promise<FStatusItem>;
  statusView(id: string): Promise<void>;
  statusViewers(id: string): Promise<{ user_id: string; viewed_at: string }[]>;
  statusDelete(id: string): Promise<void>;
  uploadStatus(file: Blob): Promise<string>;
  statusUrls(paths: string[]): Promise<Record<string, string>>;
  subscribeExtras(onEvent: () => void): () => void;
}
// yk-eof
