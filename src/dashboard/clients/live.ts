import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';

/**
 * Instant delivery and presence for client chats, without any database change.
 * - "inbox": your own private topic. When someone sends you a message they ping it, so your chat updates at once.
 * - "pair": a topic shared only by the two people in a chat, for "online" and "typing".
 * Only ids travel here, never message text. Messages themselves still go through the database functions.
 */
export function useInbox(meId: string, onPing: (from: string) => void): void {
  const cb = useRef(onPing);
  cb.current = onPing;
  useEffect(() => {
    if (meId === '') return;
    const ch = supabase.channel('yk-inbox-' + meId);
    ch.on('broadcast', { event: 'ping' }, (m) => {
      const from = (m.payload as { from?: string } | undefined)?.from;
      if (typeof from === 'string') cb.current(from);
    });
    ch.subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [meId]);
}

export function pingPerson(toId: string, meId: string): void {
  const ch = supabase.channel('yk-inbox-' + toId, { config: { broadcast: { ack: false } } });
  ch.subscribe((s) => {
    if (s === 'SUBSCRIBED') { void ch.send({ type: 'broadcast', event: 'ping', payload: { from: meId } }).finally(() => { void supabase.removeChannel(ch); }); }
  });
  window.setTimeout(() => { void supabase.removeChannel(ch); }, 8000);
}

export function usePair(meId: string, otherId: string): { online: boolean; typing: boolean; sendTyping: () => void } {
  const [online, setOnline] = useState<boolean>(false);
  const [typing, setTyping] = useState<boolean>(false);
  const chRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const last = useRef<number>(0);
  useEffect(() => {
    setOnline(false); setTyping(false);
    if (meId === '' || otherId === '') return;
    const topic = 'yk-pair-' + [meId, otherId].sort().join('-');
    const ch = supabase.channel(topic, { config: { presence: { key: meId } } });
    let timer = 0;
    ch.on('presence', { event: 'sync' }, () => setOnline(Object.keys(ch.presenceState()).includes(otherId)));
    ch.on('broadcast', { event: 'typing' }, (m) => {
      const from = (m.payload as { from?: string } | undefined)?.from;
      if (from !== otherId) return;
      setTyping(true); window.clearTimeout(timer); timer = window.setTimeout(() => setTyping(false), 4000);
    });
    ch.subscribe((s) => { if (s === 'SUBSCRIBED') void ch.track({ at: Date.now() }); });
    chRef.current = ch;
    return () => { window.clearTimeout(timer); chRef.current = null; void supabase.removeChannel(ch); };
  }, [meId, otherId]);
  const sendTyping = () => {
    const now = Date.now();
    if (now - last.current < 2500 || !chRef.current) return;
    last.current = now;
    void chRef.current.send({ type: 'broadcast', event: 'typing', payload: { from: meId } });
  };
  return { online, typing, sendTyping };
}
// yk-eof
