import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from './backend';
import { notify, playSound, signal } from '../notify';
import { getPrefs } from '../prefs';
import type { FChannel, FMessage, FProfile, PostArgs, RoomState, UploadedFile } from './types';

export type Status = 'loading' | 'ready' | 'error';
const PAGE = 40;
const KEEP = 400;

interface Ctx {
  status: Status; error: string;
  me: FProfile | null; meId: string;
  channels: FChannel[]; active: FChannel | null; activeId: string;
  messages: FMessage[]; hasMore: boolean; loadingMore: boolean; initialUnread: number;
  pinned: FMessage[];
  members: FProfile[]; byId: (id: string | null) => FProfile | undefined;
  online: Set<string>; typingNames: string[];
  reads: Record<string, string>;
  open: (channelId: string) => void; close: () => void;
  loadOlder: () => Promise<void>;
  send: (a: { body: string; replyTo: string | null; files: { kind: PostArgs['kind']; items: UploadedFile[] }[]; mentions: string[] }) => Promise<boolean>;
  retry: (temp: string) => void; discard: (temp: string) => void;
  patch: (m: FMessage) => void;
  act: <T>(fn: () => Promise<T>, okMsg?: string) => Promise<T | null>;
  refreshChannels: () => Promise<void>; refreshMembers: () => Promise<void>; refreshPinned: () => Promise<void>;
  setTyping: (on: boolean) => void;
  saveMe: (p: FProfile) => void;
  openDm: (userId: string) => Promise<void>;
  jumpTo: (m: FMessage) => Promise<boolean>;
  flashId: string;
}
const C = createContext<Ctx | null>(null);
export function useForum(): Ctx {
  const v = useContext(C);
  if (!v) throw new Error('Forum is not ready.');
  return v;
}

const msgOf = (e: unknown): string => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
const byTime = (a: FMessage, b: FMessage): number => (a.created_at === b.created_at ? a.id.localeCompare(b.id) : a.created_at.localeCompare(b.created_at));

export function ForumProvider({ children, initialSlug, onSlug }: { children: ReactNode; initialSlug: string; onSlug: (slug: string) => void }) {
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string>('');
  const [me, setMe] = useState<FProfile | null>(null);
  const [channels, setChannels] = useState<FChannel[]>([]);
  const [members, setMembers] = useState<FProfile[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [store, setStore] = useState<Record<string, FMessage[]>>({});
  const [more, setMore] = useState<Record<string, boolean>>({});
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [pinned, setPinned] = useState<FMessage[]>([]);
  const [room, setRoom] = useState<RoomState>({ online: [], typing: [] });
  const [initialUnread, setInitialUnread] = useState<number>(0);
  const [flashId, setFlashId] = useState<string>('');
  const [reads, setReads] = useState<Record<string, string>>({});

  const meId = me?.user_id ?? '';
  const ref = useRef({ activeId: '', channels: [] as FChannel[], store: {} as Record<string, FMessage[]>, meId: '', members: [] as FProfile[], me: null as FProfile | null });
  ref.current = { activeId, channels, store, meId, members, me };
  const roomRef = useRef<{ setTyping: (c: string | null) => void; leave: () => void } | null>(null);
  const seen = useRef<Set<string>>(new Set());
  const chTimer = useRef<number>(0);
  const pinnedRef = useRef<FMessage[]>([]);
  pinnedRef.current = pinned;
  const slugRef = useRef({ initialSlug, onSlug });
  slugRef.current = { initialSlug, onSlug };

  const act = useCallback(async <T,>(fn: () => Promise<T>, okMsg?: string): Promise<T | null> => {
    try {
      const r = await fn();
      if (okMsg) signal('saved', okMsg, '', 'purple');
      return r;
    } catch (e) {
      signal('warning', msgOf(e), '', 'red');
      return null;
    }
  }, []);

  const refreshChannels = useCallback(async () => {
    try { setChannels(await api.channels()); } catch { /* keep the old list */ }
  }, []);
  const refreshMembers = useCallback(async () => {
    try {
      const list = await api.members();
      setMembers(list);
      const mine = list.find((x) => x.user_id === ref.current.meId);
      if (mine) setMe(mine);
    } catch { /* keep the old list */ }
  }, []);
  const refreshPinned = useCallback(async () => {
    const id = ref.current.activeId;
    if (!id) { setPinned([]); return; }
    try { const p = await api.pinned(id); if (ref.current.activeId === id) setPinned(p); } catch { /* ignore */ }
  }, []);

  const upsert = useCallback((m: FMessage) => {
    setStore((s) => {
      const cur = s[m.channel_id];
      if (!cur) return s;
      const i = cur.findIndex((x) => x.id === m.id);
      let next: FMessage[];
      if (i >= 0) { next = cur.slice(); next[i] = m; }
      else {
        const t = m.temp ? cur.findIndex((x) => x.temp === m.temp) : -1;
        if (t >= 0) { next = cur.slice(); next[t] = m; } else next = [...cur, m].sort(byTime);
      }
      if (next.length > KEEP) next = next.slice(next.length - KEEP);
      return { ...s, [m.channel_id]: next };
    });
  }, []);

  const markRead = useCallback((channelId: string) => {
    setChannels((cs) => cs.map((c) => (c.id === channelId ? { ...c, unread: 0, mention_unread: 0 } : c)));
    void api.markRead(channelId).catch(() => { /* next refresh fixes the count */ });
  }, []);

  const loadChannel = useCallback(async (channelId: string) => {
    const unread = ref.current.channels.find((c) => c.id === channelId)?.unread ?? 0;
    setInitialUnread(unread);
    try {
      if (!ref.current.store[channelId]) {
        const page = await api.messages(channelId, null, PAGE);
        page.forEach((m) => seen.current.add(m.id));
        setStore((s) => ({ ...s, [channelId]: page }));
        setMore((s) => ({ ...s, [channelId]: page.length >= PAGE }));
      } else {
        const page = await api.messages(channelId, null, PAGE);
        page.forEach((m) => seen.current.add(m.id));
        setStore((s) => {
          const cur = (s[channelId] ?? []).filter((x) => !x.temp || x.pending || x.failed);
          const map = new Map<string, FMessage>();
          [...(s[channelId] ?? []), ...page].forEach((m) => map.set(m.id, m));
          const merged = Array.from(map.values()).sort(byTime);
          const tail = cur.filter((x) => x.temp);
          return { ...s, [channelId]: [...merged.filter((x) => !x.temp), ...tail] };
        });
      }
      markRead(channelId);
    } catch (e) {
      signal('warning', msgOf(e), '', 'red');
    }
  }, [markRead]);

  const open = useCallback((channelId: string) => {
    setActiveId(channelId);
    setPinned([]);
    const c = ref.current.channels.find((x) => x.id === channelId);
    if (c) slugRef.current.onSlug(c.slug);
    void loadChannel(channelId);
    void api.pinned(channelId).then((p) => { if (ref.current.activeId === channelId) setPinned(p); }).catch(() => { /* ignore */ });
  }, [loadChannel]);

  const close = useCallback(() => { setActiveId(''); slugRef.current.onSlug(''); roomRef.current?.setTyping(null); }, []);

  // start-up
  useEffect(() => {
    let dead = false;
    let off = () => { /* not subscribed yet */ };
    (async () => {
      try {
        const who = await api.me();
        if (dead) return;
        setMe(who.profile);
        ref.current.meId = who.userId;
        const [cs, ms] = await Promise.all([api.channels(), api.members()]);
        if (dead) return;
        setChannels(cs); setMembers(ms);
        ref.current.channels = cs;
        setStatus('ready');
        const want = cs.find((c) => c.slug === slugRef.current.initialSlug);
        if (want) open(want.id);
        else if (window.matchMedia('(min-width: 861px)').matches) { const g = cs.find((c) => c.slug === 'general') ?? cs[0]; if (g) open(g.id); }
        roomRef.current = api.joinRoom(who.userId, (s) => { if (!dead) setRoom(s); });
        off = api.subscribe((e) => {
          if (e.type === 'channels') { void refreshChannels(); return; }
          if (e.type === 'members') { void refreshMembers(); return; }
          void api.message(e.id).then((m) => {
            if (!m || dead) return;
            const r = ref.current;
            const loaded = r.store[m.channel_id];
            const isNew = !seen.current.has(m.id);
            seen.current.add(m.id);
            if (loaded) upsert(m);
            if (m.channel_id === r.activeId && (m.pinned_at !== null || pinnedRef.current.some((x) => x.id === m.id))) void refreshPinned();
            const focused = document.visibilityState === 'visible' && m.channel_id === r.activeId;
            const mentioned0 = m.mentions.includes(r.meId);
            // Touch only the one list row that changed; reload the whole list only for a chat we do not know yet.
            if (isNew && !m.deleted_at) {
              if (!r.channels.some((c) => c.id === m.channel_id)) { window.clearTimeout(chTimer.current); chTimer.current = window.setTimeout(() => { void refreshChannels(); }, 250); }
              else setChannels((cs) => cs.map((c) => (c.id !== m.channel_id ? c : {
                ...c,
                unread: m.user_id !== r.meId && !focused ? c.unread + 1 : c.unread,
                mention_unread: m.user_id !== r.meId && !focused && mentioned0 ? c.mention_unread + 1 : c.mention_unread,
                last: { user_id: m.user_id, kind: m.kind, snippet: m.body.slice(0, 80), created_at: m.created_at },
              })));
            }
            if (!isNew || m.user_id === r.meId || m.deleted_at) return;
            if (focused) { markRead(m.channel_id); playSound('message'); return; }
            const p = getPrefs();
            if (!p.alertForum) return;
            const ch = r.channels.find((c) => c.id === m.channel_id);
            const who2 = r.members.find((x) => x.user_id === m.user_id);
            const mentioned = m.mentions.includes(r.meId);
            const label = (ch?.kind === 'dm' ? '' : '#' + (ch?.name ?? 'forum') + ' · ') + (who2?.display_name ?? 'Someone');
            const snip = m.kind === 'text' ? m.body.slice(0, 90) : m.kind === 'image' ? 'Sent a photo' : m.kind === 'video' ? 'Sent a video' : m.kind === 'audio' ? 'Sent a voice note' : m.kind === 'poll' ? 'Started a poll' : m.kind === 'event' ? 'Created an event' : 'Sent a file';
            signal(mentioned ? 'mention' : 'message', label, snip, 'aqua', '/dashboard/forum?c=' + (ch?.slug ?? ''));
          });
        });
      } catch (e) {
        if (!dead) { setError(msgOf(e)); setStatus('error'); }
      }
    })();
    return () => { dead = true; off(); roomRef.current?.leave(); roomRef.current = null; window.clearTimeout(chTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep reading while the tab is open on a channel
  useEffect(() => {
    const vis = () => { if (document.visibilityState === 'visible' && ref.current.activeId) markRead(ref.current.activeId); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [markRead]);

  const messages = useMemo(() => store[activeId] ?? [], [store, activeId]);
  const active = useMemo(() => channels.find((c) => c.id === activeId) ?? null, [channels, activeId]);
  const byId = useCallback((id: string | null) => (id ? ref.current.members.find((m) => m.user_id === id) : undefined), []);
  const byIdMemo = useMemo(() => {
    const map = new Map(members.map((m) => [m.user_id, m] as const));
    return (id: string | null) => (id ? map.get(id) : undefined);
  }, [members]);
  void byId;

  const loadOlder = useCallback(async () => {
    const id = ref.current.activeId;
    const cur = ref.current.store[id];
    if (!id || !cur || cur.length === 0 || loadingMore) return;
    setLoadingMore(true);
    try {
      const first = cur.find((x) => !x.temp);
      const page = await api.messages(id, first ? first.created_at : null, PAGE);
      page.forEach((m) => seen.current.add(m.id));
      setStore((s) => {
        const map = new Map<string, FMessage>();
        [...page, ...(s[id] ?? [])].forEach((m) => map.set(m.id, m));
        return { ...s, [id]: Array.from(map.values()).sort(byTime) };
      });
      setMore((s) => ({ ...s, [id]: page.length >= PAGE }));
    } catch (e) { signal('warning', msgOf(e), '', 'red'); } finally { setLoadingMore(false); }
  }, [loadingMore]);

  const doPost = useCallback(async (temp: string, a: PostArgs) => {
    try {
      const m = await api.post(a);
      seen.current.add(m.id);
      upsert({ ...m, temp });
      setStore((s) => ({ ...s, [a.channelId]: (s[a.channelId] ?? []).map((x) => (x.temp === temp ? { ...m } : x)) }));
      // Update just this row of the list. Reloading the whole list after every message was slow.
      setChannels((cs) => cs.map((c) => (c.id === a.channelId ? { ...c, last: { user_id: m.user_id, kind: m.kind, snippet: m.body.slice(0, 80), created_at: m.created_at } } : c)));
    } catch (e) {
      setStore((s) => ({ ...s, [a.channelId]: (s[a.channelId] ?? []).map((x) => (x.temp === temp ? { ...x, pending: false, failed: msgOf(e) } : x)) }));
    }
  }, [upsert]);

  const pendingArgs = useRef<Record<string, PostArgs>>({});
  const send = useCallback<Ctx['send']>(async ({ body, replyTo, files, mentions }) => {
    const channelId = ref.current.activeId;
    const me2 = ref.current.me;
    if (!channelId || !me2) return false;
    const groups: PostArgs[] = [];
    if (files.length === 0) groups.push({ channelId, kind: 'text', body, replyTo, attachments: [], mentions });
    else files.forEach((g, i) => groups.push({ channelId, kind: g.kind, body: i === 0 ? body : '', replyTo: i === 0 ? replyTo : null, attachments: g.items, mentions: i === 0 ? mentions : [] }));
    for (const a of groups) {
      const temp = 'tmp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      pendingArgs.current[temp] = a;
      const stub: FMessage = {
        id: temp, temp, channel_id: channelId, user_id: me2.user_id, kind: a.kind, body: a.body, reply_to: a.replyTo, reply: null, mentions: a.mentions,
        pinned_at: null, edited_at: null, deleted_at: null, created_at: new Date().toISOString(), pending: true,
        attachments: a.attachments.map((u, i) => ({ id: temp + i, path: u.path, kind: a.kind === 'text' ? 'file' : a.kind, mime: u.mime, size: u.size, name: u.name, width: u.width ?? null, height: u.height ?? null, duration_ms: u.duration_ms ?? null, waveform: u.waveform ?? null })),
        reactions: [], poll: null, event: null,
      };
      if (a.replyTo) {
        const src = ref.current.store[channelId]?.find((x) => x.id === a.replyTo);
        if (src) stub.reply = { id: src.id, user_id: src.user_id, kind: src.kind, deleted: false, snippet: src.body.slice(0, 120) };
      }
      setStore((s) => ({ ...s, [channelId]: [...(s[channelId] ?? []), stub] }));
      void doPost(temp, a);
    }
    roomRef.current?.setTyping(null);
    return true;
  }, [doPost]);

  const retry = useCallback((temp: string) => {
    const a = pendingArgs.current[temp];
    if (!a) return;
    setStore((s) => ({ ...s, [a.channelId]: (s[a.channelId] ?? []).map((x) => (x.temp === temp ? { ...x, pending: true, failed: undefined } : x)) }));
    void doPost(temp, a);
  }, [doPost]);
  const discard = useCallback((temp: string) => {
    const a = pendingArgs.current[temp];
    delete pendingArgs.current[temp];
    const id = a?.channelId ?? ref.current.activeId;
    setStore((s) => ({ ...s, [id]: (s[id] ?? []).filter((x) => x.temp !== temp) }));
  }, []);

  const patch = useCallback((m: FMessage) => { upsert(m); if (m.pinned_at !== undefined) void refreshPinned(); }, [upsert, refreshPinned]);

  const setTyping = useCallback((on: boolean) => { roomRef.current?.setTyping(on ? ref.current.activeId : null); }, []);
  const saveMe = useCallback((p: FProfile) => { setMe(p); setMembers((ms) => ms.map((m) => (m.user_id === p.user_id ? p : m))); }, []);

  const openDm = useCallback(async (userId: string) => {
    const ch = await act(() => api.openDm(userId));
    if (!ch) return;
    await refreshChannels();
    ref.current.channels = [...ref.current.channels.filter((c) => c.id !== ch.id), ch];
    open(ch.id);
  }, [act, refreshChannels, open]);

  const jumpTo = useCallback(async (m: FMessage): Promise<boolean> => {
    if (m.channel_id !== ref.current.activeId) open(m.channel_id);
    for (let i = 0; i < 6; i++) {
      const cur = ref.current.store[m.channel_id] ?? [];
      if (cur.some((x) => x.id === m.id)) { setFlashId(m.id); window.setTimeout(() => setFlashId(''), 2200); return true; }
      if (i === 0 && !ref.current.store[m.channel_id]) { await new Promise((r) => window.setTimeout(r, 400)); continue; }
      const first = cur.find((x) => !x.temp);
      if (!first) break;
      const page = await api.messages(m.channel_id, first.created_at, PAGE).catch(() => [] as FMessage[]);
      if (page.length === 0) break;
      setStore((s) => {
        const map = new Map<string, FMessage>();
        [...page, ...(s[m.channel_id] ?? [])].forEach((x) => map.set(x.id, x));
        return { ...s, [m.channel_id]: Array.from(map.values()).sort(byTime) };
      });
      ref.current.store = { ...ref.current.store, [m.channel_id]: [...page, ...cur].sort(byTime) };
    }
    notify({ kind: 'info', title: 'That message is too far back to jump to.', log: false });
    return false;
  }, [open]);

  // Read receipts: ask who has read the open chat, now and every few seconds while it is on screen.
  useEffect(() => {
    setReads({});
    if (activeId === '') return;
    let gone = false;
    const pull = () => {
      if (document.hidden) return;
      void api.reads(activeId).then((rows) => {
        if (gone) return;
        const next: Record<string, string> = {};
        for (const r of rows) next[r.user_id] = r.last_read_at;
        setReads((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
      });
    };
    pull();
    const t = window.setInterval(pull, 5000);
    return () => { gone = true; window.clearInterval(t); };
  }, [activeId]);

  const online = useMemo(() => new Set(room.online), [room.online]);
  const typingNames = useMemo(
    () => room.typing.filter((t) => t.channelId === activeId).map((t) => byIdMemo(t.userId)?.display_name ?? 'Someone'),
    [room.typing, activeId, byIdMemo]);

  const value: Ctx = {
    status, error, me, meId, channels, active, activeId, messages, hasMore: more[activeId] ?? false, loadingMore, initialUnread, pinned,
    members, byId: byIdMemo, online, typingNames, reads, open, close, loadOlder, send, retry, discard, patch, act,
    refreshChannels, refreshMembers, refreshPinned, setTyping, saveMe, openDm, jumpTo, flashId,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
// yk-eof
