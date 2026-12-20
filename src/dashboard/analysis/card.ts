import { avatarSpec } from './avatar';
import { ACCENT_HEX, BIAS_HEX, KIND_LABEL } from './types';
import type { Analysis } from './types';

const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
};
function fit(c: CanvasRenderingContext2D, t: string, max: number): string {
  if (c.measureText(t).width <= max) return t;
  let s = t; while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1);
  return s + '…';
}

export interface CardInfo { rrText: string; riskPips: number | null; dir: 'buy' | 'sell' | null }

/** A clean 1080-wide analysis card: avatar, pair, bias, levels, risk to reward and the marked-up picture. */
export async function renderCard(a: Analysis, info: CardInfo, picture: Blob | null): Promise<Blob | null> {
  const W = 1080;
  const lv = a.levels.filter((l) => l.p.trim() !== '').slice(0, 8);
  const pic = picture ? await createImageBitmap(picture).catch(() => null) : null;
  const picH = pic ? Math.round(Math.min(620, (W - 120) * (pic.height / pic.width))) : 0;
  const H = 330 + (lv.length > 0 ? 70 + lv.length * 58 : 0) + (pic ? picH + 50 : 0) + 130;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); if (!c) return null;
  const accent = ACCENT_HEX[a.accent];
  c.fillStyle = '#F4F1FA'; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, W, 260); g.addColorStop(0, '#17171D'); g.addColorStop(1, accent);
  c.fillStyle = g; c.fillRect(0, 0, W, 260);
  // avatar
  const s = avatarSpec(a.pair);
  c.save(); c.beginPath(); c.arc(130, 130, 78, 0, 6.3); c.clip();
  c.fillStyle = s.a; c.fillRect(40, 40, 180, 180); c.fillStyle = s.b; c.beginPath(); c.moveTo(220, 40); c.lineTo(220, 220); c.lineTo(40, 220); c.closePath(); c.fill(); c.restore();
  c.lineWidth = 8; c.strokeStyle = '#fff'; c.beginPath(); c.arc(130, 130, 82, 0, 6.3); c.stroke();
  c.fillStyle = '#fff'; c.font = '800 34px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(s.ta, 104, 112); c.fillText(s.tb, 158, 158); c.textAlign = 'left';
  // title
  c.fillStyle = '#fff'; c.font = '800 56px system-ui,sans-serif'; c.fillText(a.pair.slice(0, 3) + '/' + a.pair.slice(3) + '  ' + a.timeframe, 240, 100);
  c.font = '600 30px system-ui,sans-serif'; c.globalAlpha = 0.9; c.fillText(fit(c, a.title, W - 300), 240, 160); c.globalAlpha = 1;
  // bias pill
  c.fillStyle = BIAS_HEX[a.bias]; rr(c, 240, 188, 220, 52, 26); c.fill();
  c.fillStyle = '#fff'; c.font = '800 26px system-ui,sans-serif'; c.fillText(a.bias.toUpperCase(), 270, 215);
  c.font = '600 24px system-ui,sans-serif'; c.globalAlpha = 0.85; c.fillText(a.status.toUpperCase(), 490, 215); c.globalAlpha = 1;
  let y = 290;
  // summary
  c.fillStyle = '#17171D'; c.font = '800 30px system-ui,sans-serif';
  const sum = info.dir ? (info.dir === 'buy' ? 'BUY idea' : 'SELL idea') + '   Risk ' + (info.riskPips ?? '-') + ' pips   R:R ' + info.rrText : 'Levels not complete yet';
  c.fillText(sum, 60, y);
  y += 40;
  if (lv.length > 0) {
    y += 10;
    for (const l of lv) {
      c.fillStyle = '#fff'; rr(c, 60, y, W - 120, 50, 14); c.fill();
      const col = l.k === 'sl' ? '#C8192E' : l.k === 'tp' ? '#2E9E6B' : l.k === 'entry' ? '#7544A8' : '#5E6E85';
      c.fillStyle = col; rr(c, 60, y, 10, 50, 5); c.fill();
      c.fillStyle = '#17171D'; c.font = '700 26px system-ui,sans-serif'; c.fillText(KIND_LABEL[l.k], 90, y + 26);
      c.textAlign = 'right'; c.font = '800 28px system-ui,sans-serif'; c.fillText(l.p, W - 90, y + 26); c.textAlign = 'left';
      if (l.note.trim() !== '') { c.fillStyle = '#5E6E85'; c.font = '500 22px system-ui,sans-serif'; c.fillText(fit(c, l.note, 420), 330, y + 26); }
      y += 58;
    }
  }
  if (pic) {
    y += 14; c.save(); rr(c, 60, y, W - 120, picH, 18); c.clip();
    const k = Math.max((W - 120) / pic.width, picH / pic.height);
    c.drawImage(pic, 60 + (W - 120 - pic.width * k) / 2, y + (picH - pic.height * k) / 2, pic.width * k, pic.height * k); c.restore(); pic.close();
    y += picH + 36;
  }
  c.fillStyle = '#8A8FA0'; c.font = '600 22px system-ui,sans-serif';
  c.fillText('Yaks Trading Flow  ·  ' + new Date(a.updated_at || Date.now()).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }), 60, H - 70);
  c.fillText('A planning note, not advice. Check every level yourself.', 60, H - 36);
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}
// yk-eof
