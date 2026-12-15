import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { Attachment } from './types';
import { deleteImage, getImage, saveImage } from './images';

interface Props { items: Attachment[]; onChange: (next: Attachment[]) => void; locked: boolean; }

function Thumb({ item, locked, onRemove }: { item: Attachment; locked: boolean; onRemove: () => void }) {
  const [url, setUrl] = useState<string>('');
  useEffect(() => {
    let made = '';
    let alive = true;
    getImage(item.id).then((b) => {
      if (alive && b) { made = URL.createObjectURL(b); setUrl(made); }
    }).catch(() => { /* ignore */ });
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [item.id]);

  return (
    <div className="ds-thumb">
      {url
        ? <a href={url} target="_blank" rel="noopener noreferrer" aria-label={'Open ' + item.name}><img src={url} alt={item.name} /></a>
        : <span className="yk-sk" style={{ width: '100%', height: '100%', borderRadius: 12 }} />}
      {!locked && (
        <button type="button" className="ds-thumb-x" onClick={onRemove} aria-label={'Remove ' + item.name}><X size={14} aria-hidden="true" /></button>
      )}
    </div>
  );
}

export default function Thumbs({ items, onChange, locked }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');

  const add = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setErr('');
    try {
      const saved: Attachment[] = [];
      for (const f of Array.from(files)) {
        if (f.type.startsWith('image/')) saved.push(await saveImage(f));
      }
      if (saved.length) onChange([...items, ...saved]);
    } catch {
      setErr('Could not store the image on this device.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const remove = (a: Attachment) => {
    onChange(items.filter((x) => x.id !== a.id));
    deleteImage(a.id).catch(() => { /* ignore */ });
  };

  return (
    <div className="ds-thumbs">
      {items.map((a) => <Thumb key={a.id} item={a} locked={locked} onRemove={() => remove(a)} />)}
      {!locked && (
        <button type="button" className="ds-add" onClick={() => input.current?.click()} disabled={busy}>
          <ImagePlus size={20} aria-hidden="true" />
          <span>{busy ? 'Saving…' : 'Add screenshot'}</span>
        </button>
      )}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { void add(e.target.files); }} />
      {err && <p className="ds-err" role="alert">{err}</p>}
    </div>
  );
}
// yk-eof
