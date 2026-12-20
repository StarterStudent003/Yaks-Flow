import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Eraser, Minus, PencilLine, Square, Trash2, Type, Undo2 } from 'lucide-react';
import type { Shape } from './types';

type Tool = Shape['t'] | 'erase';
type P = [number, number];
const COLORS = ['#C8192E', '#00B8D4', '#7544A8', '#F5B301', '#2E9E6B', '#17171D', '#FFFFFF'];
const WIDTHS = [2, 4, 7];

function segDist(p: P, a: P, b: P): number {
  const dx = b[0] - a[0], dy = b[1] - a[1]; const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function hit(s: Shape, p: P, r: number): boolean {
  if (s.t === 'text') return Math.abs(p[0] - s.pts[0][0]) < r * 6 && Math.abs(p[1] - s.pts[0][1]) < r * 2;
  if (s.t === 'box') { const a = s.pts[0], b = s.pts[s.pts.length - 1]; const c: P[] = [a, [b[0], a[1]], b, [a[0], b[1]], a]; return c.slice(1).some((q, i) => segDist(p, c[i], q) < r); }
  for (let i = 1; i < s.pts.length; i++) if (segDist(p, s.pts[i - 1], s.pts[i]) < r) return true;
  return s.pts.length === 1 && Math.hypot(p[0] - s.pts[0][0], p[1] - s.pts[0][1]) < r;
}

/** Draws the picture and the shapes. `W` and `H` are the size being drawn at; line widths scale with W. */
export function paintAll(ctx: CanvasRenderingContext2D, bmp: ImageBitmap | null, W: number, H: number, shapes: Shape[]): void {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  if (bmp) ctx.drawImage(bmp, 0, 0, W, H);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of shapes) {
    const pts = s.pts.map((p): P => [p[0] * W, p[1] * H]);
    const lw = s.w * (W / 600);
    ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineWidth = lw;
    if (s.t === 'text') {
      ctx.font = '700 ' + Math.round((12 + s.w * 3) * (W / 600)) + 'px system-ui,sans-serif'; ctx.textBaseline = 'middle';
      const tx = s.txt ?? '';
      const m = ctx.measureText(tx); const h = (12 + s.w * 3) * (W / 600);
      ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = s.c === '#FFFFFF' ? '#17171D' : '#FFFFFF'; ctx.fillRect(pts[0][0] - 4, pts[0][1] - h * 0.7, m.width + 8, h * 1.4); ctx.restore();
      ctx.fillStyle = s.c === '#FFFFFF' ? '#FFFFFF' : s.c; if (s.c === '#FFFFFF') { ctx.save(); ctx.fillStyle = '#17171D'; ctx.fillRect(pts[0][0] - 4, pts[0][1] - h * 0.7, m.width + 8, h * 1.4); ctx.restore(); ctx.fillStyle = '#FFFFFF'; }
      ctx.fillText(tx, pts[0][0], pts[0][1]);
      continue;
    }
    ctx.beginPath();
    if (s.t === 'pen') {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]);
      if (pts.length === 1) ctx.arc(l[0], l[1], lw / 2, 0, 6.3);
      ctx.stroke();
    } else if (s.t === 'box') {
      const a = pts[0], b = pts[pts.length - 1];
      ctx.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      ctx.save(); ctx.globalAlpha = 0.14; ctx.fill(); ctx.restore(); ctx.stroke();
    } else {
      const a = pts[0], b = pts[pts.length - 1];
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      if (s.t === 'arrow') {
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const hl = 10 + lw * 2.2;
        ctx.beginPath(); ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] - hl * Math.cos(ang - 0.45), b[1] - hl * Math.sin(ang - 0.45));
        ctx.lineTo(b[0] - hl * Math.cos(ang + 0.45), b[1] - hl * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill();
      }
    }
  }
}

/** Renders the picture with its drawings at full size (at most 1800 pixels wide). */
export async function renderPng(src: Blob, shapes: Shape[]): Promise<Blob | null> {
  const bmp = await createImageBitmap(src);
  const k = Math.min(1, 1800 / bmp.width);
  const W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'); if (!ctx) { bmp.close(); return null; }
  paintAll(ctx, bmp, W, H, shapes); bmp.close();
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

export default function Markup({ src, shapes, onChange }: { src: Blob; shapes: Shape[]; onChange: (s: Shape[]) => void }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const bmp = useRef<ImageBitmap | null>(null);
  const cur = useRef<Shape | null>(null);
  const live = useRef<Shape[]>(shapes);
  const [tool, setTool] = useState<Tool>('arrow');
  const [color, setColor] = useState<string>(COLORS[0]);
  const [width, setWidth] = useState<number>(4);
  const [ready, setReady] = useState<boolean>(false);
  const [text, setText] = useState<{ x: number; y: number; v: string } | null>(null);
  const [armed, setArmed] = useState<boolean>(false);
  live.current = shapes;

  const draw = useCallback(() => {
    const c = cv.current; const b = bmp.current; const w = wrap.current;
    if (!c || !b || !w) return;
    const W = w.clientWidth; if (W <= 0) return;
    const H = Math.round(W * (b.height / b.width)); const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; }
    const ctx = c.getContext('2d'); if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintAll(ctx, b, W, H, cur.current ? [...live.current, cur.current] : live.current);
  }, []);

  useEffect(() => {
    let dead = false; setReady(false);
    void createImageBitmap(src).then((b) => { if (dead) { b.close(); return; } bmp.current?.close(); bmp.current = b; setReady(true); }).catch(() => { /* not a picture */ });
    return () => { dead = true; };
  }, [src]);
  useEffect(() => { if (ready) draw(); }, [ready, shapes, draw]);
  useEffect(() => {
    const w = wrap.current; if (!w || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => draw()); ro.observe(w);
    return () => ro.disconnect();
  }, [draw]);
  useEffect(() => () => { bmp.current?.close(); bmp.current = null; }, []);

  const pt = (e: React.PointerEvent): P => {
    const r = (cv.current as HTMLCanvasElement).getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const down = (e: React.PointerEvent) => {
    if (!ready) return;
    const p = pt(e);
    if (tool === 'erase') {
      const r = 0.025; const i = [...live.current].reverse().findIndex((s) => hit(s, p, r));
      if (i >= 0) { const idx = live.current.length - 1 - i; onChange(live.current.filter((_, j) => j !== idx)); }
      return;
    }
    if (tool === 'text') { e.preventDefault(); window.setTimeout(() => setText({ x: p[0], y: p[1], v: '' }), 0); return; }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    cur.current = { t: tool, c: color, w: width, pts: [p] };
    draw();
  };
  const move = (e: React.PointerEvent) => {
    const s = cur.current; if (!s) return;
    const p = pt(e);
    if (s.t === 'pen') s.pts.push(p); else s.pts = [s.pts[0], p];
    draw();
  };
  const up = () => {
    const s = cur.current; cur.current = null;
    if (!s) return;
    const a = s.pts[0], b = s.pts[s.pts.length - 1];
    if (s.t !== 'pen' && Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.008) { draw(); return; }
    onChange([...live.current, s].slice(-400));
  };
  const commitText = () => {
    if (text && text.v.trim() !== '') onChange([...live.current, { t: 'text', c: color, w: width, pts: [[text.x, text.y]], txt: text.v.trim().slice(0, 120) }]);
    setText(null);
  };

  const T: { id: Tool; label: string; icon: typeof PencilLine }[] = [
    { id: 'arrow', label: 'Arrow', icon: ArrowUpRight }, { id: 'line', label: 'Line', icon: Minus }, { id: 'box', label: 'Box', icon: Square },
    { id: 'pen', label: 'Pen', icon: PencilLine }, { id: 'text', label: 'Text', icon: Type }, { id: 'erase', label: 'Erase one', icon: Eraser },
  ];
  return (
    <div className="ac-markup">
      <div className="ac-tools" role="toolbar" aria-label="Drawing tools">
        {T.map((x) => { const I = x.icon; return <button key={x.id} type="button" className={tool === x.id ? 'is-on' : ''} aria-pressed={tool === x.id} aria-label={x.label} title={x.label} onClick={() => setTool(x.id)}><I size={18} aria-hidden="true" /></button>; })}
        <span className="ac-sep" aria-hidden="true" />
        <button type="button" aria-label="Undo" title="Undo" disabled={shapes.length === 0} onClick={() => onChange(live.current.slice(0, -1))}><Undo2 size={18} aria-hidden="true" /></button>
        <button type="button" className={armed ? 'is-danger' : ''} aria-label={armed ? 'Tap again to clear everything' : 'Clear all'} title="Clear all" disabled={shapes.length === 0} onClick={() => { if (armed) { onChange([]); setArmed(false); } else { setArmed(true); window.setTimeout(() => setArmed(false), 2500); } }}><Trash2 size={18} aria-hidden="true" /></button>
      </div>
      <div className="ac-tools ac-tools2">
        {COLORS.map((c) => <button key={c} type="button" className={'ac-sw' + (color === c ? ' is-on' : '')} style={{ background: c }} aria-label={'Colour ' + c} aria-pressed={color === c} onClick={() => setColor(c)} />)}
        <span className="ac-sep" aria-hidden="true" />
        {WIDTHS.map((w) => <button key={w} type="button" className={width === w ? 'is-on' : ''} aria-label={'Thickness ' + w} aria-pressed={width === w} onClick={() => setWidth(w)}><i style={{ height: w + 1 }} /></button>)}
      </div>
      <div ref={wrap} className="ac-canvaswrap">
        <canvas ref={cv} className={'ac-canvas' + (tool === 'erase' ? ' is-erase' : '')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Drawing area" />
        {text && (
          <input className="yk-in ac-textin" autoFocus value={text.v} maxLength={120} placeholder="Type, then press Enter" style={{ left: text.x * 100 + '%', top: text.y * 100 + '%' }}
            onChange={(e) => setText({ ...text, v: e.target.value })} onBlur={commitText} onKeyDown={(e) => { if (e.key === 'Enter') commitText(); if (e.key === 'Escape') setText(null); }} />
        )}
        {!ready && <p className="ac-muted ac-loading">Loading picture…</p>}
      </div>
    </div>
  );
}
// yk-eof
