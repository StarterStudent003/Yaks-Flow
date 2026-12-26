import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

export type Who = { role: string; client: boolean; staff: boolean; ready: boolean };
const cache: { uid: string; staff: boolean } = { uid: '', staff: false };

/** What the signed-in person is. The server decides what they may do; this only decides what to show. */
export function useWho(): Who {
  const { user, profile } = useAuth();
  const uid = user?.id ?? '';
  const [staff, setStaff] = useState<boolean>(cache.uid === uid ? cache.staff : false);
  const [ready, setReady] = useState<boolean>(cache.uid === uid && uid !== '');
  useEffect(() => {
    if (uid === '') return;
    if (cache.uid === uid) { setStaff(cache.staff); setReady(true); return; }
    let live = true;
    void supabase.rpc('c_is_staff').then(({ data, error }) => {
      const s = !error && data === true;
      cache.uid = uid; cache.staff = s;
      if (live) { setStaff(s); setReady(true); }
    });
    return () => { live = false; };
  }, [uid]);
  const role = profile?.role ?? '';
  return { role, client: role === 'client', staff, ready };
}
// yk-eof
