import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Eraser, Eye, EyeOff, Minus, PencilLine, Square, Trash2, Undo2, X } from 'lucide-react';
import './draw.css';

type Tool = 'pen' | 'line' | 'arrow' | 'box' | 'erase';
type P = [number, number];
interface Shape { t: Exclude<Tool, 'erase'>; c: string; pts: P[]; }

const COLORS = ['#C8192E', '#00B8D4', '#7544A8', '#F5B301', '#17171D'];
// Drawings are kept while you stay on the page, per pair and timeframe.
const KEEP = new Map<string, Shape[]>();

function segDist(p: P, a: P, b: P): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function hit(s: Shape, p: P, r: number): boolean {
  if (s.t === 'box') {
    const [a, b] = [s.pts[0], s.pts[s.pts.length - 1]];
    const c: P[] = [a, [b[0], a[1]], b, [a[0], b[1]], a];
    return c.slice(1).some((q, i) => segDist(p, c[i], q) < r);
  }
  for (let i = 1; i < s.pts.length; i++) if (segDist(p, s.pts[i - 1], s.pts[i]) < r) return true;
  return s.pts.length === 1 && Math.hypot(p[0] - s.pts[0][0], p[1] - s.pts[0][1]) < r;
}

function paint(ctx: CanvasRenderingContext2D, w: number, h: number, shapes: Shape[]): void {
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.5;
  for (const s of shapes) {
    const pts = s.pts.map((p): P => [p[0] * w, p[1] * h]);
    ctx.strokeStyle = s.c; ctx.fillStyle = s.c;
    ctx.beginPath();
    if (s.t === 'pen') {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      const l = pts[pts.length - 1];
      ctx.lineTo(l[0], l[1]);
      if (pts.length === 1) ctx.arc(l[0], l[1], 1.2, 0, 6.3);
      ctx.stroke();
    } else if (s.t === 'box') {
      const a = pts[0], b = pts[pts.length - 1];
      ctx.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      ctx.save(); ctx.globalAlpha = 0.12; ctx.fill(); ctx.restore(); ctx.stroke();
    } else {
      const a = pts[0], b = pts[pts.length - 1];
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      if (s.t === 'arrow' && Math.hypot(b[0] - a[0], b[1] - a[1]) > 8) {
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        ctx.beginPath();
        ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] - 14 * Math.cos(ang - 0.45), b[1] - 14 * Math.sin(ang - 0.45));
        ctx.lineTo(b[0] - 14 * Math.cos(ang + 0.45), b[1] - 14 * Math.sin(ang + 0.45));
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

export default function DrawLayer({ storeKey }: { storeKey: string }) {
  const [on, setOn] = useState<boolean>(false);
  const [show, setShow] = useState<boolean>(true);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState<string>(COLORS[0]);
  const [count, setCount] = useState<number>(0);
  const cv = useRef<HTMLCanvasElement>(null);
  const shapes = useRef<Shape[]>([]);
  const cur = useRef<Shape | null>(null);
  const erasing = useRef<boolean>(false);
  const raf = useRef<number>(0);
  const size = useRef<{ w: number; h: number }>({ w: 1, h: 1 });

  const draw = useCallback(() => {
    raf.current = 0;
    const c = cv.current; const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const { w, h } = size.current;
    ctx.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
    paint(ctx, w, h, show ? (cur.current ? [...shapes.current, cur.current] : shapes.current) : []);
  }, [show]);
  const queue = useCallback(() => { if (!raf.current) raf.current = requestAnimationFrame(draw); }, [draw]);

  // a pair or timeframe has its own drawings
  useEffect(() => {
    shapes.current = KEEP.get(storeKey) ?? [];
    setCount(shapes.current.length);
    queue();
  }, [storeKey, queue]);

  useEffect(() => {
    const c = cv.current;
    if (!c || !c.parentElement) return;
    const fit = () => {
      const r = c.parentElement!.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      size.current = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
      c.width = Math.round(size.current.w * d); c.height = Math.round(size.current.h * d);
      queue();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c.parentElement);
    return () => { ro.disconnect(); if (raf.current) cancelAnimationFrame(raf.current); raf.current = 0; };
  }, [queue]);

  useEffect(() => { queue(); }, [show, queue]);

  const keep = () => { KEEP.set(storeKey, shapes.current); setCount(shapes.current.length); };
  const undo = () => { shapes.current = shapes.current.slice(0, -1); keep(); queue(); };
  const clear = () => { shapes.current = []; keep(); queue(); };

  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); shapes.current = shapes.current.slice(0, -1); KEEP.set(storeKey, shapes.current); setCount(shapes.current.length); queue(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [on, storeKey, queue]);

  const pt = (e: React.PointerEvent): P => {
    const r = cv.current!.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
  };
  const eraseAt = (p: P) => {
    const { w, h } = size.current;
    const r = 14 / Math.min(w, h);
    const left = shapes.current.filter((s) => !hit(s, p, r));
    if (left.length !== shapes.current.length) { shapes.current = left; keep(); queue(); }
  };
  const down = (e: React.PointerEvent) => {
    if (!on || !show || e.button > 0) return;
    cv.current!.setPointerCapture(e.pointerId);
    const p = pt(e);
    if (tool === 'erase') { eraseAt(p); erasing.current = true; return; }
    cur.current = { t: tool, c: color, pts: [p] };
    queue();
  };
  const move = (e: React.PointerEvent) => {
    if (erasing.current) { eraseAt(pt(e)); return; }
    const s = cur.current;
    if (!s) return;
    const evs = typeof e.nativeEvent.getCoalescedEvents === 'function' ? e.nativeEvent.getCoalescedEvents() : [];
    const list = evs.length > 0 ? evs : [e.nativeEvent];
    const r = cv.current!.getBoundingClientRect();
    for (const ev of list) {
      const p: P = [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))];
      if (s.t === 'pen') s.pts.push(p);
      else s.pts = [s.pts[0], p];
    }
    queue();
  };
  const up = () => {
    const s = cur.current;
    cur.current = null;
    erasing.current = false;
    if (s) {
      const ok = s.t === 'pen' ? s.pts.length > 1 : s.pts.length > 1 && Math.hypot((s.pts[1][0] - s.pts[0][0]) * size.current.w, (s.pts[1][1] - s.pts[0][1]) * size.current.h) > 4;
      if (ok) { shapes.current = [...shapes.current, s]; keep(); }
    }
    queue();
  };

  const T: { id: Tool; label: string; icon: typeof Minus }[] = [
    { id: 'pen', label: 'Freehand pen', icon: PencilLine }, { id: 'line', label: 'Line', icon: Minus },
    { id: 'arrow', label: 'Arrow', icon: ArrowUpRight }, { id: 'box', label: 'Box', icon: Square }, { id: 'erase', label: 'Eraser', icon: Eraser },
  ];

  return (
    <>
      <canvas ref={cv} className={'yk-draw' + (on && show ? ' is-on' : '')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true" />
      <div className={'yk-drawbar' + (on ? ' is-open' : '')} role="toolbar" aria-label="Drawing tools">
        <button type="button" className={'yk-dbtn yk-dmain' + (on ? ' is-on' : '')} aria-pressed={on} aria-label={on ? 'Stop drawing' : 'Draw on chart'} title={on ? 'Stop drawing' : 'Draw on chart'}
          onClick={() => { setOn((v) => !v); if (!show) setShow(true); }}>
          {on ? <X size={18} aria-hidden="true" /> : <PencilLine size={18} aria-hidden="true" />}
        </button>
        {on && (
          <>
            {T.map((x) => (
              <button key={x.id} type="button" className={'yk-dbtn' + (tool === x.id ? ' is-on' : '')} aria-pressed={tool === x.id} aria-label={x.label} title={x.label} onClick={() => setTool(x.id)}>
                <x.icon size={18} aria-hidden="true" />
              </button>
            ))}
            <span className="yk-dsep" aria-hidden="true" />
            {COLORS.map((c) => (
              <button key={c} type="button" className={'yk-dcol' + (color === c ? ' is-on' : '')} style={{ background: c }} aria-label={'Colour ' + c} aria-pressed={color === c} onClick={() => { setColor(c); if (tool === 'erase') setTool('pen'); }} />
            ))}
            <span className="yk-dsep" aria-hidden="true" />
            <button type="button" className="yk-dbtn" aria-label="Undo" title="Undo" disabled={count === 0} onClick={undo}><Undo2 size={18} aria-hidden="true" /></button>
            <button type="button" className="yk-dbtn" aria-label="Clear all drawings" title="Clear all" disabled={count === 0} onClick={clear}><Trash2 size={18} aria-hidden="true" /></button>
            <button type="button" className="yk-dbtn" aria-pressed={!show} aria-label={show ? 'Hide drawings' : 'Show drawings'} title={show ? 'Hide drawings' : 'Show drawings'} onClick={() => setShow((v) => !v)}>
              {show ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
            </button>
          </>
        )}
      </div>
    </>
  );
}
// yk-eof
