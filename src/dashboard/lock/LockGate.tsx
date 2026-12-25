import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import LockScreen from './LockScreen';
import { noteHidden, noteVisible, useLockData, useLocked, wipeLock } from './store';

/** Nothing inside is drawn while the passcode screen is up, so there is no page underneath to peek at. */
export default function LockGate({ children }: { children: ReactNode }) {
  const d = useLockData();
  const locked = useLocked();
  const { user } = useAuth();
  useEffect(() => { if (d.on && user && d.uid !== user.id) wipeLock(); }, [d.on, d.uid, user]);
  useEffect(() => {
    if (!d.on) return;
    const vis = (): void => { if (document.visibilityState === 'hidden') noteHidden(); else noteVisible(); };
    const hide = (): void => noteHidden();
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', hide);
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', hide); };
  }, [d.on]);
  if (d.on && locked) return <LockScreen />;
  return <>{children}</>;
}
// yk-eof
