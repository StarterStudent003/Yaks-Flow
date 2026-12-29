import { supabase } from '../../lib/supabase';

export type Portal = 'client' | 'staff';
export const NOT_YOUR_PORTAL: Record<Portal, string> = {
  client: 'This is not your portal. This is the client portal. Administrators sign in on the administrator login page.',
  staff: 'This is not your portal. This is the administrator portal. Clients sign in on the Client login page.',
};

/** Right after a password sign-in: is this person using the other group's door? If so they are signed out again.
 *  This is a courtesy gate for the screen. What each person may do is still decided by the database rules. */
export async function wrongPortal(here: Portal): Promise<boolean> {
  try {
    const { data: u } = await supabase.auth.getUser();
    const id = u.user?.id;
    if (!id) return false;
    const { data } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle();
    const role = (data as { role?: string } | null)?.role ?? '';
    const bad = here === 'client' ? role === 'admin' : role === 'client';
    if (bad) await supabase.auth.signOut();
    return bad;
  } catch { return false; }
}
// yk-eof
