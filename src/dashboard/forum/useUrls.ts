import { useEffect, useState } from 'react';
import { api } from './backend';

/** Signed links for private files. Links are cached in the api layer. */
export function useUrls(paths: string[]): Record<string, string> {
  const [map, setMap] = useState<Record<string, string>>({});
  const key = paths.join('|');
  useEffect(() => {
    if (paths.length === 0) return;
    let dead = false;
    api.signedUrls(paths).then((m) => { if (!dead) setMap((o) => ({ ...o, ...m })); }).catch(() => { /* the file shows as unavailable */ });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return map;
}
// yk-eof
