// Small browser helpers for pictures and voice notes.
export const MAX_FILE = 50 * 1024 * 1024;

export function fmtBytes(n: number): string {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  return (Math.round((n / (1024 * 1024)) * 10) / 10) + ' MB';
}
export function fmtDur(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export async function shrinkImage(file: Blob, max: number, square: boolean): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file);
  let sw = bmp.width, sh = bmp.height, sx = 0, sy = 0;
  if (square) { const s = Math.min(sw, sh); sx = Math.floor((sw - s) / 2); sy = Math.floor((sh - s) / 2); sw = s; sh = s; }
  const k = Math.min(1, max / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Your browser cannot prepare pictures.');
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  bmp.close();
  const blob: Blob | null = await new Promise((res) => c.toBlob((b) => res(b), 'image/webp', 0.82));
  if (!blob) throw new Error('Could not prepare the picture.');
  return { blob, width: w, height: h };
}

export function pickRecorderMime(): string {
  const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  if (typeof MediaRecorder === 'undefined') return '';
  return list.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

export interface Recording { stop: () => Promise<{ blob: Blob; ms: number; wave: number[] }>; cancel: () => void; }

/** Records the microphone. `onLevel` gets 0..1 about 15 times a second. */
export async function startRecording(onLevel: (v: number) => void): Promise<Recording> {
  if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') throw new Error('Voice notes are not supported on this device.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const mime = pickRecorderMime();
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ac = new AC();
  const an = ac.createAnalyser();
  an.fftSize = 512;
  ac.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize);
  const levels: number[] = [];
  const t0 = Date.now();
  const timer = window.setInterval(() => {
    an.getByteTimeDomainData(buf);
    let sq = 0;
    for (const b of buf) { const d = (b - 128) / 128; sq += d * d; }
    const v = Math.min(1, Math.sqrt(sq / buf.length) * 5);
    levels.push(v);
    onLevel(v);
  }, 66);
  const close = () => { window.clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); void ac.close().catch(() => { /* closed */ }); };
  rec.start(250);
  return {
    cancel() { try { rec.stop(); } catch { /* stopped */ } close(); },
    stop() {
      return new Promise((resolve, reject) => {
        rec.onstop = () => {
          close();
          const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
          const bars = 48;
          const wave: number[] = [];
          for (let i = 0; i < bars; i++) {
            const a = Math.floor((i / bars) * levels.length), b = Math.max(a + 1, Math.floor(((i + 1) / bars) * levels.length));
            let m = 0;
            for (let j = a; j < b && j < levels.length; j++) m = Math.max(m, levels[j]);
            wave.push(Math.round(m * 9));
          }
          if (blob.size === 0) reject(new Error('Nothing was recorded.')); else resolve({ blob, ms: Date.now() - t0, wave });
        };
        try { rec.stop(); } catch (e) { close(); reject(e instanceof Error ? e : new Error('Could not stop recording.')); }
      });
    },
  };
}

export function mimeBase(m: string): string { return m.split(';')[0].trim().toLowerCase(); }
export function kindOfFile(f: { type: string }): 'image' | 'video' | 'audio' | 'file' {
  const t = f.type.toLowerCase();
  if (t.startsWith('image/') && t !== 'image/svg+xml') return 'image';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('audio/')) return 'audio';
  return 'file';
}
// yk-eof
