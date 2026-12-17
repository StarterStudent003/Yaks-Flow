import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, CalendarPlus, FileUp, Image as ImageIcon, Mic, Paperclip, Send, Smile, Trash2, X } from 'lucide-react';
import { api } from './backend';
import Avatar from './Avatar';
import EmojiPicker from './EmojiPicker';
import { MAX_FILE, fmtBytes, fmtDur, kindOfFile, mimeBase, shrinkImage, startRecording } from './media';
import type { Recording } from './media';
import { useForum } from './store';
import type { FMessage, UploadedFile } from './types';
import { signal } from '../notify';

interface Staged { id: string; file: File; kind: 'image' | 'video' | 'audio' | 'file'; preview: string; }
const uid = (): string => Math.random().toString(36).slice(2, 10);

interface Props {
  canPost: boolean; why: string; isStaff: boolean;
  replyTo: FMessage | null; onClearReply: () => void;
  editing: FMessage | null; onDoneEdit: () => void;
  onPoll: () => void; onEvent: () => void;
}

export default function Composer(p: Props) {
  const f = useForum();
  const [text, setText] = useState<string>('');
  const [staged, setStaged] = useState<Staged[]>([]);
  const [emoji, setEmoji] = useState<boolean>(false);
  const [menu, setMenu] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [rec, setRec] = useState<{ ms: number; level: number } | null>(null);
  const [drag, setDrag] = useState<boolean>(false);
  const [mention, setMention] = useState<{ q: string; at: number } | null>(null);
  const ta = useRef<HTMLTextAreaElement | null>(null);
  const recRef = useRef<Recording | null>(null);
  const recTimer = useRef<number>(0);
  const typedAt = useRef<number>(0);
  const photoIn = useRef<HTMLInputElement | null>(null);
  const fileIn = useRef<HTMLInputElement | null>(null);

  const grow = () => { const t = ta.current; if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 160) + 'px'; };
  useEffect(grow, [text]);
  useEffect(() => { if (p.editing) { setText(p.editing.body); ta.current?.focus(); } }, [p.editing]);
  useEffect(() => { if (p.replyTo) ta.current?.focus(); }, [p.replyTo]);
  useEffect(() => () => { window.clearInterval(recTimer.current); recRef.current?.cancel(); }, []);
  useEffect(() => { setText(''); setStaged([]); setMention(null); }, [f.activeId]);

  const cands = useMemo(() => {
    if (!mention) return [];
    const q = mention.q.toLowerCase();
    return f.members.filter((m) => m.user_id !== f.meId && !m.banned && (m.username.includes(q) || m.display_name.toLowerCase().includes(q))).slice(0, 6);
  }, [mention, f.members, f.meId]);

  const onText = (v: string, caret: number) => {
    setText(v);
    const m = /(^|\s)@([a-z0-9_]{0,24})$/i.exec(v.slice(0, caret));
    setMention(m ? { q: m[2], at: caret - m[2].length - 1 } : null);
    const now = Date.now();
    if (v.trim() !== '' && now - typedAt.current > 2500) { typedAt.current = now; f.setTyping(true); }
  };
  const insertMention = (username: string) => {
    if (!mention) return;
    const t = ta.current;
    const caret = t?.selectionStart ?? text.length;
    const next = text.slice(0, mention.at) + '@' + username + ' ' + text.slice(caret);
    setText(next); setMention(null);
    window.setTimeout(() => { t?.focus(); const c = mention.at + username.length + 2; t?.setSelectionRange(c, c); }, 0);
  };
  const insertEmoji = (e: string) => {
    const t = ta.current; const a = t?.selectionStart ?? text.length; const b = t?.selectionEnd ?? text.length;
    setText(text.slice(0, a) + e + text.slice(b));
    window.setTimeout(() => { t?.focus(); t?.setSelectionRange(a + e.length, a + e.length); }, 0);
  };

  const addFiles = (list: FileList | File[], only?: 'media') => {
    const arr = Array.from(list);
    const next: Staged[] = [];
    for (const file of arr) {
      if (file.size > MAX_FILE) { signal('warning', file.name + ' is bigger than ' + fmtBytes(MAX_FILE) + '.', '', 'red'); continue; }
      const kind = kindOfFile(file);
      if (only === 'media' && kind === 'file') { signal('warning', file.name + ' is not a photo or video.', '', 'red'); continue; }
      next.push({ id: uid(), file, kind, preview: kind === 'image' || kind === 'video' ? URL.createObjectURL(file) : '' });
    }
    if (next.length > 0) setStaged((s) => [...s, ...next].slice(0, 10));
  };
  const drop = (id: string) => setStaged((s) => { const x = s.find((y) => y.id === id); if (x?.preview) URL.revokeObjectURL(x.preview); return s.filter((y) => y.id !== id); });

  const uploadOne = async (s: Staged): Promise<UploadedFile> => {
    if (s.kind === 'image' && mimeBase(s.file.type) !== 'image/gif') {
      const r = await shrinkImage(s.file, 1920, false);
      const name = s.file.name.replace(/\.[^.]+$/, '') + '.webp';
      const { path } = await api.upload(r.blob, name);
      return { path, mime: 'image/webp', size: r.blob.size, name, width: r.width, height: r.height };
    }
    const { path } = await api.upload(s.file, s.file.name);
    return { path, mime: mimeBase(s.file.type) || 'application/octet-stream', size: s.file.size, name: s.file.name };
  };

  const canSend = p.canPost && !busy && (text.trim() !== '' || staged.length > 0);
  const submit = async () => {
    if (!canSend) return;
    const body = text.trim();
    setBusy(true);
    try {
      if (p.editing) {
        const m = await f.act(() => api.edit(p.editing!.id, body));
        if (m) { f.patch(m); p.onDoneEdit(); setText(''); }
        return;
      }
      const ids = f.members.filter((m) => new RegExp('@' + m.username + '(?![a-z0-9_])', 'i').test(body)).map((m) => m.user_id);
      const groups: { kind: 'image' | 'video' | 'audio' | 'file'; items: UploadedFile[] }[] = [];
      if (staged.length > 0) {
        for (const s of staged) {
          const u = await uploadOne(s);
          const g = groups.find((x) => x.kind === s.kind && s.kind === 'image');
          if (g) g.items.push(u); else groups.push({ kind: s.kind, items: [u] });
        }
      }
      const ok = await f.send({ body, replyTo: p.replyTo?.id ?? null, files: groups, mentions: ids });
      if (ok) { staged.forEach((s) => s.preview && URL.revokeObjectURL(s.preview)); setStaged([]); setText(''); p.onClearReply(); setEmoji(false); }
    } catch (e) {
      signal('warning', e instanceof Error ? e.message : 'The upload failed. Try again.', '', 'red');
    } finally { setBusy(false); }
  };

  const startVoice = async () => {
    if (rec || !p.canPost) return;
    try {
      const r = await startRecording((level) => setRec((x) => (x ? { ...x, level } : x)));
      recRef.current = r;
      const t0 = Date.now();
      setRec({ ms: 0, level: 0 });
      recTimer.current = window.setInterval(() => setRec((x) => (x ? { ...x, ms: Date.now() - t0 } : x)), 200);
    } catch { signal('warning', 'The microphone is not available. Allow it in your browser, then try again.', '', 'red'); }
  };
  const stopVoice = async (send: boolean) => {
    const r = recRef.current; recRef.current = null;
    window.clearInterval(recTimer.current); setRec(null);
    if (!r) return;
    if (!send) { r.cancel(); return; }
    setBusy(true);
    try {
      const out = await r.stop();
      if (out.ms < 600) return;
      const ext = out.blob.type.includes('mp4') ? 'm4a' : out.blob.type.includes('ogg') ? 'ogg' : 'webm';
      const name = 'voice-' + Date.now() + '.' + ext;
      const { path } = await api.upload(out.blob, name);
      await f.send({ body: '', replyTo: p.replyTo?.id ?? null, mentions: [], files: [{ kind: 'audio', items: [{ path, mime: mimeBase(out.blob.type) || 'audio/webm', size: out.blob.size, name, duration_ms: out.ms, waveform: out.wave }] }] });
      p.onClearReply();
    } catch (e) { signal('warning', e instanceof Error ? e.message : 'The voice note was not sent.', '', 'red'); } finally { setBusy(false); }
  };

  if (!p.canPost) return <div className="fm-locked" role="status">{p.why}</div>;

  return (
    <div className={'fm-comp' + (drag ? ' is-drag' : '')}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrag(true); } }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files); }}>
      {(p.replyTo || p.editing) && (
        <div className="fm-ctx">
          <span><b>{p.editing ? 'Editing message' : 'Replying to ' + (f.byId(p.replyTo?.user_id ?? null)?.display_name ?? 'member')}</b>
            <small>{(p.editing ?? p.replyTo)?.body.slice(0, 100) || 'Attachment'}</small></span>
          <button type="button" onClick={() => { if (p.editing) { p.onDoneEdit(); setText(''); } else p.onClearReply(); }} aria-label="Cancel"><X size={16} /></button>
        </div>
      )}
      {staged.length > 0 && (
        <div className="fm-staged">
          {staged.map((s) => (
            <div key={s.id} className="fm-st">
              {s.kind === 'image' ? <img src={s.preview} alt="" /> : s.kind === 'video' ? <video src={s.preview} muted /> : <span className="fm-st-f"><FileUp size={18} /><small>{s.file.name.slice(0, 14)}</small></span>}
              <button type="button" onClick={() => drop(s.id)} aria-label={'Remove ' + s.file.name}><X size={12} /></button>
            </div>
          ))}
        </div>
      )}
      {emoji && <div className="fm-pop-emoji"><EmojiPicker onPick={insertEmoji} onClose={() => setEmoji(false)} /></div>}
      {menu && (
        <div className="fm-attach" role="menu">
          <button type="button" role="menuitem" onClick={() => { setMenu(false); photoIn.current?.click(); }}><ImageIcon size={18} /> Photos & videos</button>
          <button type="button" role="menuitem" onClick={() => { setMenu(false); fileIn.current?.click(); }}><FileUp size={18} /> Document</button>
          <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onPoll(); }}><BarChart3 size={18} /> Poll</button>
          {p.isStaff && <button type="button" role="menuitem" onClick={() => { setMenu(false); p.onEvent(); }}><CalendarPlus size={18} /> Event</button>}
        </div>
      )}
      {mention && cands.length > 0 && (
        <div className="fm-mlist" role="listbox" aria-label="Mention a member">
          {cands.map((m) => <button key={m.user_id} type="button" role="option" aria-selected="false" onMouseDown={(e) => e.preventDefault()} onClick={() => insertMention(m.username)}><Avatar p={m} size={28} /><span><b>{m.display_name}</b><small>@{m.username}</small></span></button>)}
        </div>
      )}
      <input ref={photoIn} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files, 'media'); e.target.value = ''; }} />
      <input ref={fileIn} type="file" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
      {rec ? (
        <div className="fm-rec">
          <button type="button" className="fm-ic is-danger" onClick={() => void stopVoice(false)} aria-label="Cancel recording"><Trash2 size={20} /></button>
          <span className="fm-rec-dot" /><b>{fmtDur(rec.ms)}</b>
          <span className="fm-rec-lvl" aria-hidden="true"><i style={{ transform: 'scaleX(' + Math.min(1, 0.08 + rec.level) + ')' }} /></span>
          <button type="button" className="fm-send" onClick={() => void stopVoice(true)} aria-label="Send voice note"><Send size={20} /></button>
        </div>
      ) : (
        <div className="fm-bar">
          <button type="button" className="fm-ic" onClick={() => { setMenu((x) => !x); setEmoji(false); }} aria-label="Attach" aria-expanded={menu}><Paperclip size={21} /></button>
          <div className="fm-field">
            <textarea ref={ta} rows={1} value={text} placeholder={p.editing ? 'Edit message' : 'Write a message'} aria-label="Message" enterKeyHint="send" maxLength={4000}
              onChange={(e) => onText(e.target.value, e.target.selectionStart)}
              onPaste={(e) => { const fl = Array.from(e.clipboardData.files); if (fl.length > 0) { e.preventDefault(); addFiles(fl); } }}
              onKeyDown={(e) => {
                if (mention && cands.length > 0 && (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey))) { e.preventDefault(); insertMention(cands[0].username); return; }
                if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(hover: hover)').matches) { e.preventDefault(); void submit(); }
                if (e.key === 'Escape') { setMention(null); setEmoji(false); setMenu(false); if (p.editing) p.onDoneEdit(); }
              }} />
            <button type="button" className="fm-ic is-in" onClick={() => { setEmoji((x) => !x); setMenu(false); }} aria-label="Emoji" aria-expanded={emoji}><Smile size={21} /></button>
          </div>
          {text.trim() === '' && staged.length === 0 && !p.editing
            ? <button type="button" className="fm-send is-mic" onClick={() => void startVoice()} disabled={busy} aria-label="Record a voice note"><Mic size={21} /></button>
            : <button type="button" className="fm-send" onClick={() => void submit()} disabled={!canSend} aria-label={p.editing ? 'Save edit' : 'Send'}><Send size={20} /></button>}
        </div>
      )}
    </div>
  );
}
// yk-eof
